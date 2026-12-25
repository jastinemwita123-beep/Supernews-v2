
(()=>{
 const cfg=window.SUPERNEWS_CONFIG||{};
 const configured=cfg.SUPABASE_URL?.startsWith('https://')&&
   cfg.SUPABASE_ANON_KEY&&
   !cfg.SUPABASE_ANON_KEY.startsWith('WEKA_');

 const $=id=>document.getElementById(id);
 const login=$('loginPanel');
 const dash=$('dashboard');
 const resetPanel=$('resetPanel');

 const say=(id,s)=>$(id).textContent=s;
 const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({
   '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
 }[c]));

 if(!configured||!window.supabase){
   $('setupNotice').hidden=false;
   $('setupNotice').textContent='Kwanza hakikisha Supabase Publishable key ipo ndani ya supabase-config.js.';
   return;
 }

 const db=window.supabase.createClient(
   cfg.SUPABASE_URL,
   cfg.SUPABASE_ANON_KEY
 );

 let imageFile=null,existingImage=null,rows=[];

 const recoveryMode=
   new URLSearchParams(window.location.hash.slice(1)).get('type')==='recovery';

 function showRecovery(){
   login.hidden=true;
   dash.hidden=true;
   resetPanel.hidden=false;
 }

 function form(){
   return {
     title_sw:$('title_sw').value.trim(),
     title_en:$('title_en').value.trim(),
     content_sw:$('content_sw').value.trim(),
     content_en:$('content_en').value.trim(),
     category:$('category').value.trim()||null
   };
 }

 function reset(){
   $('articleForm').reset();
   $('editingId').value='';
   imageFile=null;
   existingImage=null;
   $('imagePreview').hidden=true;
   say('editorMessage','');
 }

 function preview(){
   if(imageFile){
     const u=URL.createObjectURL(imageFile);
     $('imagePreview').innerHTML=`<img src="${u}" alt="Article image preview">`;
     $('imagePreview').hidden=false;
   }else if(existingImage){
     $('imagePreview').innerHTML=`<img src="${esc(existingImage)}" alt="Article image">`;
     $('imagePreview').hidden=false;
   }else{
     $('imagePreview').hidden=true;
   }
 }

 async function load(){
   const {data,error}=await db.from('articles')
     .select('id,title_sw,title_en,status,created_at,published_at,image_url,content_sw,content_en,category')
     .order('created_at',{ascending:false})
     .limit(100);

   if(error){
     say('editorMessage','Imeshindikana kusoma makala. Hakiki ruhusa za admin.');
     return;
   }

   rows=data||[];
   const drafts=rows.filter(x=>x.status==='draft');
   const pub=rows.filter(x=>x.status==='published');

   $('totalDrafts').textContent=drafts.length;
   $('totalPublished').textContent=pub.length;

   $('draftList').innerHTML=drafts.map(a=>`
     <div class="list-item">
       <strong>${esc(a.title_sw||a.title_en||'Rasimu')}</strong>
       <div class="mini-actions">
         <button data-edit="${a.id}">Fungua</button>
         <button data-pub="${a.id}">Chapisha</button>
         <button data-del="${a.id}">Futa</button>
       </div>
     </div>
   `).join('')||'<p class="muted">Hakuna rasimu.</p>';

   $('articleListAdmin').innerHTML=pub.map(a=>`
     <div class="list-item">
       <strong>${esc(a.title_sw||a.title_en)}</strong>
       <div class="mini-actions">
         <button data-edit="${a.id}">Hariri</button>
         <button data-del="${a.id}">Futa</button>
       </div>
     </div>
   `).join('')||'<p class="muted">Bado hakuna makala.</p>';

   document.querySelectorAll('[data-edit]').forEach(b=>
     b.onclick=()=>edit(b.dataset.edit)
   );
   document.querySelectorAll('[data-pub]').forEach(b=>
     b.onclick=()=>publishExisting(b.dataset.pub)
   );
   document.querySelectorAll('[data-del]').forEach(b=>
     b.onclick=()=>deleteArticle(b.dataset.del)
   );
 }

 function edit(id){
   const a=rows.find(x=>String(x.id)===String(id));
   if(!a)return;

   $('editingId').value=a.id;
   $('title_sw').value=a.title_sw||'';
   $('title_en').value=a.title_en||'';
   $('content_sw').value=a.content_sw||'';
   $('content_en').value=a.content_en||'';
   $('category').value=a.category||'';

   existingImage=a.image_url||null;
   imageFile=null;
   preview();

   say('editorMessage','Una hariri makala iliyochaguliwa.');
   window.scrollTo({top:0,behavior:'smooth'});
 }

 async function uploadImage(){
   if(!imageFile)return existingImage;

   const ext=(imageFile.name.split('.').pop()||'jpg')
     .toLowerCase().replace(/[^a-z0-9]/g,'');

   const path=`${crypto.randomUUID()}.${ext}`;

   const {error}=await db.storage.from('article-images')
     .upload(path,imageFile,{
       contentType:imageFile.type,
       upsert:false
     });

   if(error)throw error;

   return db.storage.from('article-images')
     .getPublicUrl(path).data.publicUrl;
 }

 async function save(status){
   const f=form();

   if(!f.title_sw||!f.content_sw){
     say('editorMessage','Weka kichwa na maudhui ya Kiswahili kwanza.');
     return;
   }

   say('editorMessage',status==='draft'?'Inahifadhi rasimu...':'Inachapisha...');

   try{
     const image_url=await uploadImage();

     const record={
       ...f,
       status,
       image_url,
       published_at:status==='published'?new Date().toISOString():null,
       updated_at:new Date().toISOString()
     };

     let q=$('editingId').value
       ?db.from('articles').update(record).eq('id',$('editingId').value)
       :db.from('articles').insert(record);

     const {error}=await q;
     if(error)throw error;

     reset();
     say('editorMessage',status==='draft'
       ?'Rasimu imehifadhiwa Supabase.'
       :'Makala imechapishwa.'
     );

     await load();
   }catch(e){
     console.error(e);
     say('editorMessage','Imeshindikana. Hakiki SQL, ruhusa za admin na mipangilio ya picha.');
   }
 }

 async function publishExisting(id){
   const {error}=await db.from('articles').update({
     status:'published',
     published_at:new Date().toISOString(),
     updated_at:new Date().toISOString()
   }).eq('id',id);

   if(error){
     say('editorMessage','Imeshindikana kuchapisha rasimu.');
     return;
   }

   await load();
 }

 async function deleteArticle(id){
   if(!confirm('Una uhakika unataka kufuta makala hii?'))return;

   const {error}=await db.from('articles').delete().eq('id',id);

   if(error){
     say('editorMessage','Imeshindikana kufuta makala.');
     return;
   }

   await load();
 }

 async function verify(){
   const {data}=await db.auth.getSession();

   if(!data.session){
     login.hidden=false;
     dash.hidden=true;
     return;
   }

   const {data:yes,error}=await db.rpc('is_supernews_admin');

   if(error||!yes){
     login.hidden=false;
     dash.hidden=true;
     say('loginMessage','Akaunti hii haijaidhinishwa kuwa msimamizi.');
     return;
   }

   login.hidden=true;
   resetPanel.hidden=true;
   dash.hidden=false;
   await load();
 }

 // Login ya kawaida
 $('loginForm').onsubmit=async e=>{
   e.preventDefault();
   say('loginMessage','Inathibitisha...');

   const {error}=await db.auth.signInWithPassword({
     email:$('email').value.trim(),
     password:$('password').value
   });

   if(error){
     say('loginMessage','Imeshindikana kuingia. Hakiki email na nenosiri.');
     return;
   }

   await verify();
 };

 // Kutuma email ya kurejesha nenosiri
 $('forgotPassword').onclick=async()=>{
   const email=$('email').value.trim();

   if(!email){
     say('loginMessage','Andika email yako kwanza, kisha bonyeza Umesahau nenosiri.');
     $('email').focus();
     return;
   }

   say('loginMessage','Inatuma email ya kurejesha nenosiri...');

   const {error}=await db.auth.resetPasswordForEmail(email,{
     redirectTo:window.location.origin+'/admin.html'
   });

   if(error){
     console.error(error);
     say('loginMessage','Imeshindikana kutuma email. Hakiki mipangilio ya Supabase.');
     return;
   }

   say('loginMessage','Email ya kurejesha nenosiri imetumwa. Angalia Inbox na Spam.');
 };

 // Kutambua link ya Password Recovery
 db.auth.onAuthStateChange((event)=>{
   if(event==='PASSWORD_RECOVERY'){
     showRecovery();
   }
 });

 // Kuhifadhi nenosiri jipya
 $('resetPasswordForm').onsubmit=async e=>{
   e.preventDefault();

   const password=$('newPassword').value;
   const confirmPassword=$('confirmPassword').value;

   if(password.length<8){
     say('resetMessage','Nenosiri liwe na angalau herufi 8.');
     return;
   }

   if(password!==confirmPassword){
     say('resetMessage','Nenosiri mbili hazifanani.');
     return;
   }

   say('resetMessage','Inahifadhi nenosiri jipya...');

   const {error}=await db.auth.updateUser({
     password:password
   });

   if(error){
     console.error(error);
     say('resetMessage','Imeshindikana kubadilisha nenosiri. Omba link mpya ya recovery.');
     return;
   }

   await db.auth.signOut();

   window.history.replaceState(
     null,
     '',
     window.location.pathname+window.location.search
   );

   resetPanel.hidden=true;
   login.hidden=false;
   dash.hidden=true;

   $('password').value='';
   $('newPassword').value='';
   $('confirmPassword').value='';

   say('loginMessage','Nenosiri limebadilishwa. Sasa ingia kwa nenosiri jipya.');
 };

 $('logout').onclick=async()=>{
   await db.auth.signOut();
   dash.hidden=true;
   login.hidden=false;
 };

 $('saveDraft').onclick=()=>save('draft');
 $('publish').onclick=()=>save('published');
 $('newArticle').onclick=reset;
 $('refresh').onclick=load;

 $('image').onchange=e=>{
   imageFile=e.target.files[0]||null;
   preview();
 };

 // Usifungue dashboard wakati link ya recovery inasubiri nenosiri jipya
 if(recoveryMode){
   showRecovery();
 }else{
   verify();
 }
})();
