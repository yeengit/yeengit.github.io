const find=s=>document.querySelector(s);
document.title=profile.name+' • Links';
find('h1').textContent=profile.name;
find('p').textContent=profile.bio;
const avatars=document.querySelectorAll('.portrait img');
avatars.forEach(img=>img.src=profile.avatar);
let timer;
function notice(message){
  clearTimeout(timer);
  find('output').textContent=message;
  timer=setTimeout(()=>find('output').textContent='',2500);
}
async function copy(value,message){
  try{await navigator.clipboard.writeText(value);notice(message)}
  catch{prompt('Copy this text',value)}
}
const options={cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit'};

find('#handle').textContent='@yeen.gg';
let checkingDiscord=false;
function showPresence(data){
  const [label,color]=({online:['Online','#39cb84'],offline:['Offline','#90939c'],idle:['Idle','#ffbd47'],dnd:['Do not disturb','#f05458']})[data?.discord_status]||['Status unavailable','#676875'];
  find('#status').dataset.tip=label;find('#discord').title=label;
  find('#status').style.background=color;
  const lines=[];
  if(data && data.discord_status!=='offline'){
    if(data.listening_to_spotify && data.spotify?.song){
      lines.push('Listening to '+[data.spotify.song,data.spotify.artist].filter(Boolean).join(' — '));
    }
    for(const a of data.activities||[]){
      if(a.type===4){if(a.state)lines.push(a.state);continue}
      if(!a.name || (a.name==='Spotify' && data.spotify?.song))continue;
      const verb=['Playing','Streaming','Listening to','Watching','','Competing in'][a.type];
      lines.push([verb,a.name].filter(Boolean).join(' '));
    }
  }
  const activity=find('#activity');
  activity.textContent=[...new Set(lines)].join(' · ');
  activity.hidden=!activity.textContent;
}
async function refreshDiscord(){
  if(document.hidden || checkingDiscord)return;
  checkingDiscord=true;
  let received=false;
  try{
    const id=profile.discordId;
    const response=await fetch('https://api.lanyard.rest/v1/users/'+id,
      {...options,signal:AbortSignal.timeout(10000)});
    if(!response.ok)return;
    const data=(await response.json()).data;
    const user=data?.discord_user;
    if(user?.id!==id)return;
    const name=user.global_name || user.username || profile.name;

    const bio=user.bio ?? data.kv?.bio ?? profile.bio;
    const firstLine=String(bio).split(/\r\n?|\n/,1)[0];
    find('p').textContent=firstLine;
    document.title=name+' • '+firstLine;
    find('h1').textContent=name;
    find('#handle').textContent='@'+user.username;
    showPresence(data);
    received=true;
    const hash=user.avatar;
    let url;
    if(hash===null){
      const index=user.discriminator && user.discriminator!=='0'
        ? Number(user.discriminator)%5 : Number((BigInt(id)>>22n)%6n);
      url='https://cdn.discordapp.com/embed/avatars/'+index+'.png';
    }else{
      if(!/^(a_)?[a-f0-9]{32}$/i.test(hash))return;
      const format=hash.startsWith('a_')?'gif':'png';
      url='https://cdn.discordapp.com/avatars/'+id+'/'+hash+'.'+format+'?size=256';
    }
    if(find('img').src===url)return;
    const next=new Image();
    next.referrerPolicy='no-referrer';
    next.src=url;
    await next.decode();
    avatars.forEach(img=>img.src=url);
    find('link[rel="icon"]').href=url;
  }catch{
    // Keep the last working photo when either service is unavailable.
  }finally{if(!received)showPresence(null);checkingDiscord=false}
}
refreshDiscord();
document.addEventListener('visibilitychange',refreshDiscord);
setInterval(refreshDiscord,15000);

async function countVisit(){
  const label=find('#count');
  if(location.protocol==='file:' || ['localhost','127.0.0.1','[::1]'].includes(location.hostname)){
    label.textContent='0';
    return;
  }
  try{
    const response=await fetch('https://abacus.jasoncameron.dev/hit/5d61a04e8dbd46bfad698eea21f13c85/visits',
      {...options,keepalive:true,signal:AbortSignal.timeout(10000)});
    const {value}=await response.json();
    if(!response.ok || !Number.isSafeInteger(value))throw Error();
    label.textContent=value.toLocaleString('en-US');
  }catch{label.textContent='—';}
}
window.addEventListener('pageshow',countVisit);
find('#handle').href=find('#discord').href='https://discord.com/users/'+profile.discordId;

find('#share').onclick=async()=>{
  if(location.protocol==='file:')return notice('Share once hosted on GitHub Pages');
  if(navigator.share){
    try{await navigator.share({title:document.title,url:location.href});return}
    catch(e){if(e.name==='AbortError')return}
  }
  copy(location.href,'Profile link copied');
};
const audio=new Audio();
audio.preload='auto';
const picker=find('.picker select');
const seek=find('.timeline input');
// The published tracks are at the site root. Local previews keep them in music/.
const tracks=profile.tracks.map(track=>({
  ...track,file:location.hostname==='yeengit.github.io'?track.file.split('/').pop():track.file
}));
let retry=false,wantsPlay=false,attempt=0;
tracks.forEach(({title},i)=>picker.add(new Option((i+1)+'. '+title,i)));
let current=0;
const stamp=t=>Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0');
function loadTrack(index,play=false){
  current=(index+tracks.length)%tracks.length;
  const {file,title,cover}=tracks[current];
  picker.selectedIndex=current;
  find('#song').textContent=title;
  find('.player .art').style.background='center / cover url("'+cover+'")';
  seek.value=0;
  seek.disabled=true;
  find('time').textContent=find('.timeline span').textContent='0:00';
  retry=false;
  wantsPlay=play;
  attempt++;
  audio.src=file;
  if(play)start();
}
function playbackError(message){
  wantsPlay=false;
  notice(tracks[current].file+' · '+message);
  console.warn('Playback failed',audio.src,audio.error?.message || message);
}
function recover(){
  if(!wantsPlay)return;
  if(!retry){
    retry=true;
    audio.src=tracks[current].file+'?retry='+Date.now();
    start();
    return;
  }
  playbackError(({2:'Network error',3:'Audio decoding failed',4:'File unavailable or unsupported'})[audio.error?.code] || 'Playback failed');
}
function start(){
  wantsPlay=true;
  const id=++attempt;
  if(audio.error){recover();return}
  audio.play().catch(error=>{
    if(id!==attempt || error.name==='AbortError')return;
    if(error.name==='NotAllowedError')playbackError('Tap Play to allow sound');
    else recover();
  });
}
audio.onerror=()=>{
  if(audio.error && wantsPlay)recover();
};
audio.onplaying=()=>{
  retry=false;
  find('output').textContent='';
};
audio.onloadedmetadata=()=>{
  seek.max=audio.duration;
  seek.disabled=false;
  find('.timeline span').textContent=stamp(audio.duration);
};
audio.ontimeupdate=()=>{
  seek.value=audio.currentTime;
  find('time').textContent=stamp(audio.currentTime);
};
audio.onplay=audio.onpause=()=>{
  find('#sound').setAttribute('aria-label',audio.paused?'Play':'Pause');
  find('#sound path').setAttribute('d',audio.paused?'M5 2v20l16-10Z':'M5 3h5v18H5zM14 3h5v18h-5z');
};
audio.onended=()=>loadTrack(current+1,true);
seek.oninput=()=>audio.currentTime=Number(seek.value);
picker.onchange=()=>loadTrack(picker.selectedIndex,true);
find('#sound').onclick=()=>{
  if(audio.paused){
    if(audio.error)retry=false;
    start();
  }else{
    wantsPlay=false;
    audio.pause();
  }
};
find('#prev').onclick=()=>loadTrack(current-1,true);
find('#next').onclick=()=>loadTrack(current+1,true);
const volume=find('#volume');
let gain=0;
function adjustVolume(){
  audio.volume=gain*Number(volume.value)/100;
  volume.title='Volume '+volume.value+'%';
}
volume.oninput=adjustVolume;
adjustVolume();
loadTrack(Math.floor(Math.random()*tracks.length));
find('#enter').addEventListener('click',()=>{
  const now=performance.now();
  opening.begin(now);
  start();
  function fade(t){
    gain=opening.ease((t-now)/3200);
    adjustVolume();
    if(gain<1)requestAnimationFrame(fade);
  }
  requestAnimationFrame(fade);
},{once:true});


