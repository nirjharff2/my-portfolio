"use strict";
const clock = document.querySelector("#clock");
const dhaka = new Intl.DateTimeFormat("en-US", {timeZone:"Asia/Dhaka",hour:"numeric",minute:"2-digit",hour12:true});
function updateClock(){
  const now=new Date();
  clock.dateTime=now.toISOString();
  clock.textContent=dhaka.format(now);
  clock.hidden=false;
  setTimeout(updateClock,60050-(Date.now()%60000));
}
updateClock();

const copy = document.querySelector("#copy");
if(navigator.clipboard){
  copy.hidden=false;
  let timer;
  copy.addEventListener("click",async()=>{
    const mail=document.querySelector("#email");
    const notice=document.querySelector("#notice");
    try{
      await navigator.clipboard.writeText(mail.textContent);
      notice.textContent="Copied";
    }catch{
      getSelection().selectAllChildren(mail);
      notice.textContent="Address selected. Use Copy to save it.";
    }
    clearTimeout(timer);
    timer=setTimeout(()=>notice.textContent="",2500);
  });
}

// A fixed-height, progressively enhanced deck. Only the two changing pages
// animate, using compositor-friendly transforms and opacity; no canvas loop,
// scroll listener, rendering library or scene images are needed.
const pages=[...document.querySelectorAll("#deck > .page")];
const deck=document.querySelector("#deck");
const controls=document.querySelector("#page-controls");
const previous=document.querySelector("#previous");
const next=document.querySelector("#next");
const edgePrevious=document.querySelector("#edge-previous");
const edgeNext=document.querySelector("#edge-next");
const counter=document.querySelector("#counter");
const navLinks=[...document.querySelectorAll("nav a[href^='#']")];
const reduce=matchMedia("(prefers-reduced-motion: reduce)");
let current=-1;
let animations=[];
let transitionId=0;

function route(hash){
  let id;
  try{id=decodeURIComponent((hash||"#about").slice(1));}
  catch{id="about";}
  if(id==="home") return {index:0,target:null};
  const target=document.getElementById(id);
  const index=pages.indexOf(target?.closest(".page"));
  return {index:index<0?0:index,target:index>=0&&target!==pages[index]?target:null};
}
function stopMotion(){
  transitionId++;
  for(const animation of animations) animation.cancel();
  animations=[];
  for(const page of pages) page.classList.remove("transitioning");
}
function syncControls(){
  previous.disabled=edgePrevious.disabled=current===0;
  const last=current===pages.length-1;
  edgeNext.disabled=last;
  next.querySelector("span").textContent=last?"Start again":"Next page";
  next.setAttribute("aria-label",last?"Return to first page":"Next page: "+pages[current+1].dataset.label);
  counter.textContent=String(current+1).padStart(2,"0")+" / "+String(pages.length).padStart(2,"0");
  counter.setAttribute("aria-label","Page "+(current+1)+" of "+pages.length+": "+pages[current].dataset.label);
  const navId=pages[current].id==="open-source"?"projects":pages[current].id;
  for(const link of navLinks){
    if(link.hash==="#"+navId)link.setAttribute("aria-current","page");
    else link.removeAttribute("aria-current");
  }
}
function show(index,{animate=true,focus=false,target=null}={}){
  if(index<0||index>=pages.length)return;
  if(index===current){
    if(target)target.scrollIntoView({block:"start"});
    if(focus)pages[index].focus({preventScroll:true});
    return;
  }
  stopMotion();
  const old=pages[current],page=pages[index],direction=current<index?1:-1;
  const canAnimate=animate&&old&&!reduce.matches&&typeof page.animate==="function";
  current=index;
  for(const item of pages){
    item.classList.toggle("active",item===page);
    item.inert=item!==page;
    if(item===page)item.removeAttribute("aria-hidden");
    else item.setAttribute("aria-hidden","true");
  }
  page.scrollTop=0;
  syncControls();
  if(focus)page.focus({preventScroll:true});
  if(target)target.scrollIntoView({block:"start"});
  if(!canAnimate)return;
  old.classList.add("transitioning");
  const depth=old.hasAttribute("data-depth")||page.hasAttribute("data-depth");
  const narrow=matchMedia("(max-width: 780px)").matches;
  const tilt=depth?(narrow?3:12):0;
  const distance=depth?(narrow?80:64):100;
  const duration=depth?360:280;
  const options={duration,easing:"cubic-bezier(.22,.75,.23,1)",fill:"both"};
  const transform=(x,angle,z=0)=>`translate3d(${x}%,0,${z}px) rotateY(${angle}deg)`;
  const outgoing=old.animate([
    {transform:transform(0,0),opacity:1},
    {transform:transform(-direction*distance,direction*tilt,depth?-60:0),opacity:0}
  ],options);
  const incoming=page.animate([
    {transform:transform(direction*distance,-direction*tilt,depth?-70:0),opacity:0},
    {transform:transform(0,0),opacity:1}
  ],options);
  animations=[outgoing,incoming];
  const id=transitionId;
  Promise.allSettled(animations.map(a=>a.finished)).then(()=>{
    if(id===transitionId)stopMotion();
  });
}
function navigate(index,hash=null,focus=true){
  if(index<0||index>=pages.length)return;
  const destination=hash||"#"+pages[index].id;
  if(location.hash!==destination)history.pushState(null,"",destination);
  const {target}=route(destination);
  show(index,{focus,target});
}

for(const page of pages)page.tabIndex=-1;
document.documentElement.classList.add("deck-ready");
controls.hidden=false;
const initial=route(location.hash);
show(initial.index,{animate:false,target:initial.target});
for(const button of [previous,edgePrevious])button.addEventListener("click",()=>navigate(current-1,null,false));
for(const button of [next,edgeNext])button.addEventListener("click",()=>navigate((current+1)%pages.length,null,false));
document.addEventListener("click",event=>{
  const link=event.target.closest("a[href^='#']");
  if(!link||event.defaultPrevented||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  const {index}=route(link.hash);
  event.preventDefault();
  navigate(index,link.hash);
});
function onHistory(){
  const {index,target}=route(location.hash);
  show(index,{focus:true,target});
}
window.addEventListener("popstate",onHistory);
window.addEventListener("hashchange",onHistory);
document.addEventListener("keydown",event=>{
  if(event.defaultPrevented||event.altKey||event.ctrlKey||event.metaKey||event.shiftKey)return;
  if(event.target.closest("input,textarea,select,button:not(.edge),summary,[contenteditable]"))return;
  if(event.key==="ArrowLeft"&&current>0){event.preventDefault();navigate(current-1);}
  if(event.key==="ArrowRight"&&current<pages.length-1){event.preventDefault();navigate(current+1);}
});
reduce.addEventListener("change",()=>stopMotion());
