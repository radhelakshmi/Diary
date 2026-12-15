const key = 'diary-archive-demo-v1';
const initial = {
  diaries: [
    {id:'d1',title:'The Year of Pranshi',subtitle:'Two parallel journeys • 2026–2031',volume_label:'Volume 01',description:'A chronicle of memories, reflections, learning and a journey still unfolding.',status:'published',cover_url:'',sort_order:1},
    {id:'d2',title:'The Journey of Kanha',subtitle:'A story of becoming',volume_label:'Volume 02',description:'Personal reflections, challenges, rediscovery and new beginnings.',status:'published',cover_url:'',sort_order:2}
  ],
  chapters: [
    {id:'c1',diary_id:'d1',chapter_number:1,title:'Two Beginnings, Unaware of Each Other',subtitle:'Two journeys moving side by side',status:'published',sort_order:1},
    {id:'c2',diary_id:'d1',chapter_number:2,title:'When a Story Found Its Next Chapter',subtitle:'Little moments and lasting lessons',status:'published',sort_order:2},
    {id:'c3',diary_id:'d2',chapter_number:1,title:'The Year I Began Becoming',subtitle:'Struggle, dreams and rediscovery',status:'published',sort_order:1}
  ],
  stories: {
    c1:'<h2>Two Beginnings, Unaware of Each Other</h2><p>Every journey has a beginning. Some stories begin long before we become aware of them. This space is reserved for your complete chapter.</p><p>Sign in to the Author demo to experiment with the writing studio. Demo changes stay in this browser only.</p>',
    c2:'<h2>When a Story Found Its Next Chapter</h2><p>A collection of little moments, innocent conversations and reflections. Replace this sample with your own story.</p>',
    c3:'<h2>The Year I Began Becoming</h2><p>A personal journey of learning, persistence and rediscovery. Your words belong here.</p>'
  }
};
export function loadDemo(){ try { return JSON.parse(localStorage.getItem(key)) || initial; } catch { return initial; } }
export function saveDemo(data){ localStorage.setItem(key, JSON.stringify(data)); }
export const demoUsers = {
  'author@diary.local': {password:'AuthorDemo123!',role:'author',name:'Archive Author',id:'demo-author'},
  'reader@diary.local': {password:'ReaderDemo123!',role:'reader',name:'Archive Reader',id:'demo-reader'}
};