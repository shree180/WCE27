// Pictures of the problem: chosen here, made small here, checked and stored by the server.
import {escape as esc} from './catalogue.js';
import {icon} from './icons.js';

export const MAX_PHOTOS=3;
const heaviest=300*1024*4/3;
export const photoURL=(b,id)=>`/api/jobs/${encodeURIComponent(b.id)}/${encodeURIComponent(id)}`;

/** Any phone photo becomes a JPEG of at most 1280 px and 300 KB. Redrawing it also drops its location. */
export async function shrink(file){
  if(!file.type.startsWith('image/')||file.size>25*1024*1024)throw Error('Choose a photo up to 25 MB.');
  const image=await createImageBitmap(file).catch(()=>null);
  if(!image)throw Error('Couldn’t read that photo. Try a JPG, PNG or WebP.');
  try{
    for(const [side,quality] of [[1280,.82],[1280,.66],[1024,.62],[800,.56],[640,.5]]){
      const scale=Math.min(1,side/Math.max(image.width,image.height)), canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.width*scale));canvas.height=Math.max(1,Math.round(image.height*scale));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(image,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',quality);
      if(data.length<heaviest)return data;
    }
    throw Error('That photo is too detailed to send. Try a different one.');
  }finally{image.close()}
}

export function photoStrip(b,removable=false){
  if(!b.photos?.length)return '';
  return `<ul class="photo-strip">${b.photos.map((id,i)=>`<li>
    <button type="button" data-photo="${esc(photoURL(b,id))}" aria-label="Open photo ${i+1} of ${b.photos.length}" aria-haspopup="dialog"><img src="${esc(photoURL(b,id))}" alt="" loading="lazy"></button>
    ${removable?`<button type="button" class="photo-x" data-remove-photo="${esc(id)}" aria-label="Remove photo ${i+1}">${icon('x',18)}</button>`:''}
  </li>`).join('')}</ul>`;
}

/** The picker on the request form. Photos wait in this list until the request itself is saved. */
export function bindPicker(root,photos){
  const list=root.querySelector('ul'), input=root.querySelector('input'), add=root.querySelector('.photo-add'), error=root.querySelector('.rq-error');
  const draw=()=>{
    list.innerHTML=photos.map((data,i)=>`<li><img src="${data}" alt="Photo ${i+1}"><button type="button" class="photo-x" data-i="${i}" aria-label="Remove photo ${i+1}">${icon('x',18)}</button></li>`).join('');
    list.hidden=!photos.length;
    add.hidden=photos.length>=MAX_PHOTOS;
    add.querySelector('span').textContent=photos.length?'Add another photo':'Add a photo of the problem';
  };
  add.onclick=()=>input.click();
  list.onclick=e=>{
    const x=e.target.closest('[data-i]');if(!x)return;
    photos.splice(+x.dataset.i,1);error.hidden=true;draw();(add.hidden?list.querySelector('button'):add).focus();
  };
  input.onchange=async()=>{
    const files=[...input.files], room=MAX_PHOTOS-photos.length;
    input.value='';error.hidden=true;add.disabled=true;
    try{for(const file of files.slice(0,room)){const data=await shrink(file);if(!photos.includes(data))photos.push(data)}
      if(files.length>room)throw Error('You can add up to '+MAX_PHOTOS+' photos. The first '+MAX_PHOTOS+' were kept.')}
    catch(problem){error.textContent=problem.message;error.hidden=false}
    finally{add.disabled=false;draw()}
  };
  draw();
}
export const pickerView=()=>`<div class="rq-photos">
  <h2>Show the problem</h2>
  <ul class="photo-strip" hidden></ul>
  <input type="file" accept="image/*" multiple hidden tabindex="-1" aria-label="Photos of the problem">
  <button type="button" class="photo-add">${icon('plus',22)}<span>Add a photo of the problem</span><small>Optional</small></button>
  <p class="rq-error" role="alert" hidden></p>
  <p class="rq-hint">Workers price a job better when they can see it. Leave out faces, addresses and documents.</p>
</div>`;
