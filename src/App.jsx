import React, {useEffect, useMemo, useRef, useState} from 'react';
import {supabase, isSupabaseConfigured} from './lib/supabase';
import {loadDemo, saveDemo, demoUsers} from './lib/demo';
import {BookOpen, Library, LockKeyhole, Feather, Search, Plus, LogOut, ChevronRight, ArrowLeft, Eye, EyeOff, Bookmark, Printer, ImagePlus, Save, Send, Trash2, Edit3, LayoutDashboard, Clock3, Menu, X, Sun, Moon, FileText, Upload, CheckCircle2} from 'lucide-react';

const emptyForm = {title:'',subtitle:'',volume_label:'',description:'',status:'draft'};
function App(){
  const [demo,setDemo] = useState(()=>!isSupabaseConfigured);
  const [session,setSession] = useState(null);
  const [profile,setProfile] = useState(null);
  const [view,setView] = useState('home');
  const [diaries,setDiaries] = useState([]);
  const [chapters,setChapters] = useState([]);
  const [stories,setStories] = useState({});
  const [selectedDiary,setSelectedDiary] = useState(null);
  const [selectedChapter,setSelectedChapter] = useState(null);
  const [search,setSearch] = useState('');
  const [loginEmail,setLoginEmail] = useState('');
  const [loginPassword,setLoginPassword] = useState('');
  const [showPassword,setShowPassword] = useState(false);
  const [error,setError] = useState('');
  const [notice,setNotice] = useState('');
  const [busy,setBusy] = useState(false);
  const [darkReader,setDarkReader] = useState(false);
  const [form,setForm] = useState(emptyForm);
  const [chapterForm,setChapterForm] = useState({title:'',subtitle:'',chapter_number:1,status:'draft'});
  const [editingDiary,setEditingDiary] = useState(null);
  const [editingChapter,setEditingChapter] = useState(null);
  const [content,setContent] = useState('');
  const [bookmarks,setBookmarks] = useState([]);
  const [mobileNav,setMobileNav] = useState(false);
  const editorRef = useRef(null);
  const author = profile?.role === 'author';

  useEffect(()=>{
    if(!isSupabaseConfigured){ const data=loadDemo(); setDiaries(data.diaries); setChapters(data.chapters); setStories(data.stories); return; }
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);
  useEffect(()=>{ if(session) loadCloud(); else if(isSupabaseConfigured){setProfile(null);setDiaries([]);setChapters([]);setStories({});} },[session]);
  async function loadCloud(){
    const {data:prof}=await supabase.from('profiles').select('*').eq('id',session.user.id).single();
    setProfile(prof);
    const {data:d}=await supabase.from('diaries').select('*').order('sort_order');
    const {data:c}=await supabase.from('chapters').select('*').order('sort_order');
    const {data:s}=await supabase.from('stories').select('*');
    setDiaries(d||[]); setChapters(c||[]);
    setStories(Object.fromEntries((s||[]).map(x=>[x.chapter_id,x.content_html])));
    const {data:b}=await supabase.from('bookmarks').select('chapter_id').eq('user_id',session.user.id);
    setBookmarks((b||[]).map(x=>x.chapter_id));
  }
  function persistDemo(next){saveDemo(next);setDiaries(next.diaries);setChapters(next.chapters);setStories(next.stories);}
  async function login(e){
    e.preventDefault();setError('');setBusy(true);
    try{
      if(isSupabaseConfigured){
        const {error}=await supabase.auth.signInWithPassword({email:loginEmail,password:loginPassword});
        if(error) throw error;
      } else {
        const u=demoUsers[loginEmail.toLowerCase()];
        if(!u||u.password!==loginPassword) throw new Error('Invalid demo credentials.');
        setProfile({id:u.id,role:u.role,display_name:u.name});setView('dashboard');
      }
    }catch(err){setError(err.message||'Unable to sign in.');}
    finally{setBusy(false);}
  }
  async function logout(){
    if(isSupabaseConfigured) await supabase.auth.signOut();
    setSession(null);setProfile(null);setView('home');setSelectedDiary(null);setSelectedChapter(null);
  }
  function openDashboard(){setView('dashboard');setNotice('');}
  function openDiary(d){setSelectedDiary(d);setSelectedChapter(null);setView('diary');}
  function openChapter(c){setSelectedChapter(c);setContent(stories[c.id]||'');setView('reader');}
  async function saveDiary(e){
    e.preventDefault();setBusy(true);
    try{
      if(isSupabaseConfigured){
        const payload={...form,created_by:session.user.id,updated_at:new Date().toISOString()};
        const q=editingDiary?supabase.from('diaries').update(payload).eq('id',editingDiary):supabase.from('diaries').insert(payload);
        const {error}=await q;if(error)throw error;await loadCloud();
      }else{
        const data=loadDemo();const item={...form,id:editingDiary||crypto.randomUUID(),sort_order:data.diaries.length+1};
        const next={...data,diaries:editingDiary?data.diaries.map(x=>x.id===editingDiary?item:x):[...data.diaries,item]};
        persistDemo(next);
      }
      setForm(emptyForm);setEditingDiary(null);setView('dashboard');setNotice('Diary saved successfully.');
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function saveChapter(e){
    e.preventDefault();if(!selectedDiary)return;setBusy(true);
    try{
      const payload={...chapterForm,diary_id:selectedDiary.id,chapter_number:Number(chapterForm.chapter_number),sort_order:Number(chapterForm.chapter_number)};
      if(isSupabaseConfigured){
        const q=editingChapter?supabase.from('chapters').update(payload).eq('id',editingChapter):supabase.from('chapters').insert(payload);
        const {error}=await q;if(error)throw error;await loadCloud();
      }else{
        const data=loadDemo();const item={...payload,id:editingChapter||crypto.randomUUID()};
        persistDemo({...data,chapters:editingChapter?data.chapters.map(x=>x.id===editingChapter?item:x):[...data.chapters,item]});
      }
      setChapterForm({title:'',subtitle:'',chapter_number:chapters.filter(c=>c.diary_id===selectedDiary.id).length+2,status:'draft'});
      setEditingChapter(null);setView('diary');setNotice('Chapter saved.');
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function saveStory(publish=false){
    if(!selectedChapter)return;setBusy(true);setError('');
    try{
      const html=editorRef.current?.innerHTML??content;
      const words=(editorRef.current?.innerText??'').trim().split(/\s+/).filter(Boolean).length;
      if(isSupabaseConfigured){
        const {data:old}=await supabase.from('stories').select('content_html').eq('chapter_id',selectedChapter.id).maybeSingle();
        if(old?.content_html) await supabase.from('story_versions').insert({chapter_id:selectedChapter.id,content_html:old.content_html,saved_by:session.user.id});
        const {error}=await supabase.from('stories').upsert({chapter_id:selectedChapter.id,content_html:html,word_count:words,updated_by:session.user.id,updated_at:new Date().toISOString()},{onConflict:'chapter_id'});
        if(error)throw error;
        if(publish){const {error:pe}=await supabase.from('chapters').update({status:'published'}).eq('id',selectedChapter.id);if(pe)throw pe;}
        await loadCloud();
      }else{
        const data=loadDemo();const next={...data,stories:{...data.stories,[selectedChapter.id]:html},chapters:data.chapters.map(c=>c.id===selectedChapter.id&&publish?{...c,status:'published'}:c)};
        persistDemo(next);
      }
      setContent(html);setNotice(publish?'Chapter published.':'Draft saved.');setView('reader');
    }catch(err){setError(err.message);}finally{setBusy(false);}
  }
  async function toggleBookmark(chapter){
    if(!profile)return;
    if(isSupabaseConfigured){
      if(bookmarks.includes(chapter.id)) await supabase.from('bookmarks').delete().eq('chapter_id',chapter.id).eq('user_id',session.user.id);
      else await supabase.from('bookmarks').insert({chapter_id:chapter.id,user_id:session.user.id});
      const {data}=await supabase.from('bookmarks').select('chapter_id').eq('user_id',session.user.id);setBookmarks((data||[]).map(x=>x.chapter_id));
    }else setBookmarks(b=>b.includes(chapter.id)?b.filter(x=>x!==chapter.id):[...b,chapter.id]);
  }
  async function uploadImage(file){
    if(!file)return;
    if(!isSupabaseConfigured){setError('Image uploads require a connected Supabase project.');return;}
    const path=`${session.user.id}/${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g,'_')}`;
    const {error}=await supabase.storage.from('diary-media').upload(path,file,{upsert:false});
    if(error){setError(error.message);return;}
    const {data}=await supabase.storage.from('diary-media').createSignedUrl(path,3600);
    if(data?.signedUrl){document.execCommand('insertImage',false,data.signedUrl);setContent(editorRef.current?.innerHTML||'');}
  }
  function toolbar(cmd,value=null){editorRef.current?.focus();document.execCommand(cmd,false,value);setContent(editorRef.current?.innerHTML||'');}
  const visibleDiaries=useMemo(()=>diaries.filter(d=>(author||d.status==='published')&&(`${d.title} ${d.subtitle||''} ${d.description||''}`).toLowerCase().includes(search.toLowerCase())),[diaries,search,author]);
  const diaryChapters=chapters.filter(c=>c.diary_id===selectedDiary?.id&&(author||c.status==='published'));
  const chapterCount=chapters.filter(c=>c.status==='published').length;
  const wordCount=(content.replace(/<[^>]*>/g,' ').trim().split(/\s+/).filter(Boolean).length);
  const signInRequired=!profile&&!session;

  return <div className="app-shell">
    <header className="topbar">
      <button className="brand" onClick={()=>setView(profile||session?'dashboard':'home')}><span className="brand-mark"><Library size={21}/></span><span><b>THE DIARY ARCHIVE</b><small>PRIVATE LIBRARY</small></span></button>
      <nav className={mobileNav?'nav open':'nav'}>
        <button onClick={()=>{setView('home');setMobileNav(false)}}>Home</button>
        {(profile||session)&&<button onClick={()=>{openDashboard();setMobileNav(false)}}>My Library</button>}
        {(profile||session)&&author&&<button onClick={()=>{setView('editor-diary');setForm(emptyForm);setEditingDiary(null);setMobileNav(false)}}>Create Diary</button>}
      </nav>
      <div className="top-actions">
        {(profile||session)?<><span className="role-pill">{author?'AUTHOR':'READER'}</span><button className="icon-btn" title="Logout" onClick={logout}><LogOut size={18}/></button></>:<button className="gold-btn small" onClick={()=>setView('login')}>Member Login <ChevronRight size={15}/></button>}
        <button className="icon-btn mobile-menu" onClick={()=>setMobileNav(!mobileNav)}>{mobileNav?<X/>:<Menu/>}</button>
      </div>
    </header>

    {view==='home'&&<main>
      <section className="hero">
        <div className="hero-copy"><div className="eyebrow"><span/> A PRIVATE COLLECTION OF STORIES</div><h1>Every volume holds<br/><em>a world of its own.</em></h1><p>A personal archive of memories, reflections and journeys — thoughtfully preserved, one chapter at a time.</p><div className="hero-actions"><button className="gold-btn" onClick={()=>setView('login')}>Enter the Library <ChevronRight size={17}/></button><span className="hero-note"><LockKeyhole size={14}/> Private member access</span></div></div>
        <div className="hero-art"><div className="halo"></div><div className="hero-book"><span>THE</span><b>DIARY<br/>ARCHIVE</b><i>VOLUMES OF LIFE</i><div className="book-rule"/></div><div className="floating-note">MEMORIES<br/><strong>KEPT WITH CARE</strong></div></div>
      </section>
      <section className="intro-strip"><div><span className="eyebrow">THE COLLECTION</span><h2>A library that grows with every story.</h2></div><p>Access is reserved for invited readers. Sign in to explore published volumes and chapters.</p></section>
      <section className="home-bottom"><div className="mini-stat"><b>01</b><span>Private archive</span></div><div className="mini-stat"><b>∞</b><span>Stories to preserve</span></div><div className="mini-stat"><b>02</b><span>Access roles</span></div></section>
    </main>}

    {view==='login'&&<main className="login-wrap"><div className="login-art"><span className="eyebrow">WELCOME BACK</span><h2>Your next chapter<br/><em>is waiting.</em></h2><p>A quiet place for meaningful words and memories.</p></div><form className="login-card" onSubmit={login}><div className="login-icon"><LockKeyhole/></div><span className="eyebrow">MEMBER ACCESS</span><h2>Sign in to your library</h2><p className="muted">Use the credentials provided by the archive author.</p>{!isSupabaseConfigured&&<div className="demo-hint"><b>Demo mode credentials</b><br/>Author: author@diary.local / AuthorDemo123!<br/>Reader: reader@diary.local / ReaderDemo123!</div>}<label>Email / Login ID<input type="email" required value={loginEmail} onChange={e=>setLoginEmail(e.target.value)} placeholder="name@example.com"/></label><label>Password<div className="password-field"><input type={showPassword?'text':'password'} required value={loginPassword} onChange={e=>setLoginPassword(e.target.value)} placeholder="Enter your password"/><button type="button" onClick={()=>setShowPassword(!showPassword)}>{showPassword?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></label>{error&&<div className="error">{error}</div>}<button className="gold-btn full" disabled={busy}>{busy?'Signing in…':'Enter Private Library'} <ChevronRight size={17}/></button><button type="button" className="text-btn" onClick={()=>setView('home')}><ArrowLeft size={15}/> Back to homepage</button></form></main>}

    {(view==='dashboard'||view==='diary'||view==='reader'||view.startsWith('editor-'))&&(profile||session)&&<div className="workspace">
      <aside className={mobileNav?'sidebar show':'sidebar'}><div className="side-label">WORKSPACE</div><button className={view==='dashboard'?'side-link active':'side-link'} onClick={openDashboard}><LayoutDashboard size={17}/> Overview</button><button className="side-link" onClick={()=>setView('dashboard')}><Library size={17}/> My Diaries</button>{author&&<><div className="side-label spaced">AUTHOR STUDIO</div><button className="side-link" onClick={()=>{setForm(emptyForm);setEditingDiary(null);setView('editor-diary')}}><Plus size={17}/> New Diary</button><button className="side-link" onClick={()=>{if(!selectedDiary&&diaries[0])setSelectedDiary(diaries[0]);setChapterForm({title:'',subtitle:'',chapter_number:1,status:'draft'});setEditingChapter(null);setView('editor-chapter')}}><FileText size={17}/> New Chapter</button></>}<div className="sidebar-bottom"><div className="profile-chip"><div className="avatar">{author?'A':'R'}</div><span><b>{profile?.display_name||session?.user?.email||'Member'}</b><small>{author?'Archive Author':'Reader'}</small></span></div><button className="side-link" onClick={logout}><LogOut size={17}/> Sign out</button></div></aside>
      <section className="content-area">
        {view==='dashboard'&&<><div className="page-heading"><div><span className="eyebrow">YOUR PRIVATE SPACE</span><h1>{author?'Author Dashboard':'Reader Library'}</h1><p>{author?'Create, organise and publish your collection.':'Explore the stories shared with you.'}</p></div>{author&&<button className="gold-btn" onClick={()=>{setForm(emptyForm);setEditingDiary(null);setView('editor-diary')}}><Plus size={17}/> New Diary</button>}</div>
          {notice&&<div className="notice"><CheckCircle2 size={17}/>{notice}</div>}
          <div className="stats-row"><div className="stat-card"><span>DIARIES</span><b>{diaries.length}</b><small>In your collection</small></div><div className="stat-card"><span>PUBLISHED CHAPTERS</span><b>{chapterCount}</b><small>Ready to read</small></div><div className="stat-card"><span>YOUR ROLE</span><b>{author?'Author':'Reader'}</b><small>Private member access</small></div></div>
          <div className="section-heading"><div><span className="eyebrow">THE ARCHIVE</span><h2>{author?'Manage your volumes':'Available volumes'}</h2></div><div className="searchbox"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search diaries…"/></div></div>
          <div className="book-grid">{visibleDiaries.map((d,i)=><article className="book-card" key={d.id}><button className="book-cover" onClick={()=>openDiary(d)}><span className="cover-volume">{d.volume_label||`VOLUME ${String(i+1).padStart(2,'0')}`}</span><span className="cover-ornament">✦</span><b>{d.title}</b><i>{d.subtitle||'A personal chronicle'}</i><span className="cover-bottom">THE DIARY ARCHIVE</span></button><div className="book-meta"><div><h3>{d.title}</h3><p>{chapters.filter(c=>c.diary_id===d.id).length} chapters · {d.status}</p></div><button className="icon-btn" onClick={()=>openDiary(d)}><ChevronRight size={18}/></button></div>{author&&<div className="card-tools"><button onClick={()=>{setEditingDiary(d.id);setForm({title:d.title,subtitle:d.subtitle||'',volume_label:d.volume_label||'',description:d.description||'',status:d.status});setView('editor-diary')}}><Edit3 size={14}/> Edit</button></div>}</article>)}</div>
        </>}
        {view==='diary'&&selectedDiary&&<><button className="back-link" onClick={openDashboard}><ArrowLeft size={16}/> Back to library</button><div className="diary-banner"><div className="banner-book"><span>{selectedDiary.volume_label||'VOLUME'}</span><b>{selectedDiary.title}</b><i>{selectedDiary.subtitle}</i></div><div><span className="eyebrow">A VOLUME IN THE ARCHIVE</span><h1>{selectedDiary.title}</h1><p>{selectedDiary.description||selectedDiary.subtitle}</p><span className="muted">{diaryChapters.length} chapters</span></div></div><div className="section-heading"><div><span className="eyebrow">TABLE OF CONTENTS</span><h2>Chapters</h2></div>{author&&<button className="gold-btn" onClick={()=>{setChapterForm({title:'',subtitle:'',chapter_number:diaryChapters.length+1,status:'draft'});setEditingChapter(null);setView('editor-chapter')}}><Plus size={16}/> Add Chapter</button>}</div><div className="chapter-list">{diaryChapters.map(c=><div className="chapter-row" key={c.id}><div className="chapter-no">{String(c.chapter_number).padStart(2,'0')}</div><div className="chapter-info"><h3>{c.title}</h3><p>{c.subtitle||'A chapter in this volume'}</p></div><span className="chapter-status">{c.status}</span><button className="icon-btn" onClick={()=>openChapter(c)}><ChevronRight/></button>{author&&<button className="icon-btn" title="Edit chapter" onClick={()=>{setEditingChapter(c.id);setChapterForm({title:c.title,subtitle:c.subtitle||'',chapter_number:c.chapter_number,status:c.status});setView('editor-chapter')}}><Edit3 size={16}/></button>}</div>)}</div></>}
        {view==='reader'&&selectedChapter&&<div className={darkReader?'reading-page dark-reading':'reading-page'}><div className="reader-toolbar"><button className="back-link" onClick={()=>setView('diary')}><ArrowLeft size={16}/> Contents</button><div className="reader-tools"><button className="icon-btn" title="Toggle reading theme" onClick={()=>setDarkReader(!darkReader)}>{darkReader?<Sun size={17}/>:<Moon size={17}/>}</button>{!author&&<button className={bookmarks.includes(selectedChapter.id)?'icon-btn bookmarked':'icon-btn'} title="Bookmark" onClick={()=>toggleBookmark(selectedChapter)}><Bookmark size={17}/></button>}<button className="icon-btn" title="Print chapter" onClick={()=>window.print()}><Printer size={17}/></button>{author&&<button className="gold-btn small" onClick={()=>{setContent(stories[selectedChapter.id]||'');setView('editor-story')}}><Edit3 size={15}/> Edit Story</button>}</div></div><article className="story-paper"><div className="story-kicker">{selectedDiary?.title||'THE DIARY ARCHIVE'} · CHAPTER {selectedChapter.chapter_number}</div><h1>{selectedChapter.title}</h1>{selectedChapter.subtitle&&<p className="story-subtitle">{selectedChapter.subtitle}</p>}<div className="story-rule"></div><div className="story-body" dangerouslySetInnerHTML={{__html:stories[selectedChapter.id]||'<p>This chapter has not been written yet.</p>'}}/><div className="story-end">✦</div><div className="story-navigation"><button onClick={()=>{const i=diaryChapters.findIndex(x=>x.id===selectedChapter.id);if(i>0)openChapter(diaryChapters[i-1]);}} disabled={diaryChapters.findIndex(x=>x.id===selectedChapter.id)<=0}>← Previous</button><span>THE END OF THIS CHAPTER</span><button onClick={()=>{const i=diaryChapters.findIndex(x=>x.id===selectedChapter.id);if(i<diaryChapters.length-1)openChapter(diaryChapters[i+1]);}} disabled={diaryChapters.findIndex(x=>x.id===selectedChapter.id)>=diaryChapters.length-1}>Next →</button></div></article></div>}
        {view==='editor-diary'&&author&&<><button className="back-link" onClick={openDashboard}><ArrowLeft size={16}/> Dashboard</button><div className="page-heading"><div><span className="eyebrow">AUTHOR STUDIO</span><h1>{editingDiary?'Edit diary':'Create a new diary'}</h1><p>Give this volume its own identity.</p></div></div><form className="form-panel" onSubmit={saveDiary}><label>Diary title<input required value={form.title} onChange={e=>setForm({...form,title:e.target.value})} placeholder="e.g. The Year of Pranshi"/></label><label>Subtitle<input value={form.subtitle} onChange={e=>setForm({...form,subtitle:e.target.value})} placeholder="A short line about this volume"/></label><label>Volume label<input value={form.volume_label} onChange={e=>setForm({...form,volume_label:e.target.value})} placeholder="Volume 01"/></label><label>Description<textarea rows="4" value={form.description} onChange={e=>setForm({...form,description:e.target.value})} placeholder="What is this diary about?"/></label><label>Visibility<select value={form.status} onChange={e=>setForm({...form,status:e.target.value})}><option value="draft">Draft — author only</option><option value="published">Published — visible to readers</option></select></label><div className="form-actions"><button type="button" className="outline-btn" onClick={openDashboard}>Cancel</button><button className="gold-btn" disabled={busy}><Save size={16}/> {busy?'Saving…':'Save Diary'}</button></div>{error&&<div className="error">{error}</div>}</form></>}
        {view==='editor-chapter'&&author&&<><button className="back-link" onClick={()=>setView('diary')}><ArrowLeft size={16}/> Back to diary</button><div className="page-heading"><div><span className="eyebrow">AUTHOR STUDIO</span><h1>{editingChapter?'Edit chapter':'Add a chapter'}</h1><p>Choose a title and position in the volume.</p></div></div><form className="form-panel" onSubmit={saveChapter}><label>Diary<select required value={selectedDiary?.id||''} onChange={e=>setSelectedDiary(diaries.find(d=>d.id===e.target.value))}><option value="">Choose a diary</option>{diaries.map(d=><option value={d.id} key={d.id}>{d.title}</option>)}</select></label><label>Chapter title<input required value={chapterForm.title} onChange={e=>setChapterForm({...chapterForm,title:e.target.value})}/></label><label>Subtitle<input value={chapterForm.subtitle} onChange={e=>setChapterForm({...chapterForm,subtitle:e.target.value})}/></label><div className="form-two"><label>Chapter number<input type="number" min="1" value={chapterForm.chapter_number} onChange={e=>setChapterForm({...chapterForm,chapter_number:e.target.value})}/></label><label>Status<select value={chapterForm.status} onChange={e=>setChapterForm({...chapterForm,status:e.target.value})}><option value="draft">Draft</option><option value="published">Published</option></select></label></div><div className="form-actions"><button type="button" className="outline-btn" onClick={()=>setView('diary')}>Cancel</button><button className="gold-btn" disabled={busy}><Save size={16}/> Save Chapter</button></div>{error&&<div className="error">{error}</div>}</form></>}
        {view==='editor-story'&&author&&selectedChapter&&<><button className="back-link" onClick={()=>setView('reader')}><ArrowLeft size={16}/> Back to story</button><div className="page-heading"><div><span className="eyebrow">WRITING STUDIO</span><h1>{selectedChapter.title}</h1><p>Write, format and preserve this chapter.</p></div><span className="word-count">{wordCount} words</span></div><div className="editor-panel"><div className="editor-toolbar"><button type="button" onClick={()=>toolbar('bold')}><b>B</b></button><button type="button" onClick={()=>toolbar('italic')}><i>I</i></button><button type="button" onClick={()=>toolbar('underline')}><u>U</u></button><span></span><button type="button" onClick={()=>toolbar('formatBlock','H2')}>H2</button><button type="button" onClick={()=>toolbar('formatBlock','H3')}>H3</button><button type="button" onClick={()=>toolbar('insertUnorderedList')}>• List</button><button type="button" onClick={()=>toolbar('justifyLeft')}>Left</button><button type="button" onClick={()=>toolbar('justifyCenter')}>Centre</button><button type="button" onClick={()=>toolbar('justifyFull')}>Justify</button><label className="upload-tool"><ImagePlus size={15}/> Add photo<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={e=>uploadImage(e.target.files?.[0])}/></label></div><div ref={editorRef} className="editable-story" contentEditable suppressContentEditableWarning onInput={e=>setContent(e.currentTarget.innerHTML)} dangerouslySetInnerHTML={{__html:content}} data-placeholder="Begin writing your story…"/><div className="editor-footer"><span>{wordCount} words · Rich text</span><div><button className="outline-btn" onClick={()=>saveStory(false)} disabled={busy}><Save size={15}/> Save Draft</button><button className="gold-btn" onClick={()=>saveStory(true)} disabled={busy}><Send size={15}/> Publish</button></div></div></div>{error&&<div className="error">{error}</div>}</>}
      </section>
    </div>}

    <footer className="footer"><span>© {new Date().getFullYear()} THE DIARY ARCHIVE</span><span>A PRIVATE COLLECTION · BUILT TO PRESERVE STORIES</span></footer>
  </div>
}
export default App;