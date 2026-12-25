import {trades,windowLabel,escape as esc} from './catalogue.js';
import {icon} from './icons.js';

const warning='<p class="error" role="alert" hidden></p>';
const row=(action,label)=>`<button class="option" data-act="${action}">${label}${icon('next',20)}</button>`;
const option=(value,label)=>`<option value="${esc(value)}">${esc(label)}</option>`;
const graphemes=new Intl.Segmenter('en',{granularity:'grapheme'});
export const initial=name=>[...graphemes.segment(name.trim())][0]?.segment.toLocaleUpperCase()??'';
// Paint that belongs in the kitchen, and the same one for the same person every time.
const paints=['#c22b68','#1d6fa5','#1f7a3a','#a8480f','#006b6a','#7a3b8f'];
const paint=id=>paints[[...String(id)].reduce((sum,c)=>(sum*31+c.codePointAt(0))>>>0,7)%paints.length];
export function avatar(worker){
  return `<span class="portrait" style="--paint:${worker.paint??paint(worker.id)}" aria-hidden="true"><b>${esc(initial(worker.name))}</b>${worker.photo?`<img width="80" height="80" loading="lazy" alt="" src="${esc(worker.photo)}">`:''}</span>`;
}
export function auth(ui,role='customer',create=false,after){
  const worker=role==='worker', title=worker?'Worker':'Customer';
  ui.dialog(create?'Create an account':title+' sign in',`
    ${after?'<p>Sign in to save this request and see available workers. Your visit is free.</p>':
    `<div class="account-types seg" role="group" aria-label="Account type">
      <button data-role="customer" aria-pressed="${!worker}">Customer</button>
      <button data-role="worker" aria-pressed="${worker}">Worker</button>
    </div>`}
    <form id="auth">
    ${create?`<label for="username">Display name</label><input id="username" name="name" autocomplete="name" required maxlength="60">`:''}
    <label for="email">Email</label><input id="email" type="email" name="email" autocapitalize="none" spellcheck="false" required maxlength="254" autocomplete="username">
    <label for="password">Password</label>
    <div class="reveal-secret"><input id="password" type="password" name="password" required minlength="${create?10:1}" maxlength="128" autocomplete="${create?'new-password':'current-password'}">
    <button type="button" aria-label="Show password" class="bare" id="show-secret">${icon('eye',22)}</button></div>
    ${create?'<small>At least 10 characters</small>':''}
    ${worker&&create?`<label for="trade">Trade</label>
      <select name="trade" id="trade" required><option value="">Choose your trade</option>${Object.keys(trades).map(t=>option(t,t)).join('')}</select>
      <label for="years">Years of experience (optional)</label>
      <input id="years" name="experience" type="number" min="0" max="60" inputmode="numeric">
      <label class="checkline"><input type="checkbox" name="optedIn">Show my profile and receive work in Shivaji Nagar</label>`:''}
    ${create?`<label class="checkline"><input type="checkbox" name="terms" required><span>I’ve read and accept the <a class="text-link" href="#terms" target="_blank">terms</a></span></label>`:''}
    ${warning}<button class="btn full" type="submit">${create?'Create '+role+' account':after?'Sign in and find workers':'Sign in'}</button>
    </form>
    <button class="text-link auth-switch">${create?'Sign in instead':'Create '+role+' account'}</button>`);
  const modal=ui.modal,form=modal.querySelector('#auth');
  for(const el of modal.querySelectorAll('[data-role]'))el.onclick=()=>{
    if(el.dataset.role!==role)auth(ui,el.dataset.role,create,after);
  };
  modal.querySelector('.auth-switch').onclick=()=>auth(ui,role,!create,after);
  modal.querySelector('#show-secret').onclick=e=>{
    const show=form.elements.password.type==='password';
    form.elements.password.type=show?'text':'password';
    e.currentTarget.setAttribute('aria-label',show?'Hide password':'Show password');
    e.currentTarget.innerHTML=icon(show?'eyeOff':'eye',22);
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    const data={role,...Object.fromEntries(new FormData(form))};
    if(create)data.terms=form.elements.terms.checked;
    if(worker&&create)data.optedIn=form.elements.optedIn.checked;
    const controls=modal.querySelectorAll('button');
    controls.forEach(el=>el.disabled=true);
    try{
      await ui.mutate(create?'register':'login',data);
      if(after)return await after();
      if(!worker&&['#bookings','#booking'].includes(location.hash.split('/')[0]))ui.draw();
      else ui.go('home',true);
      if(worker&&create)editProfile(ui);
    }catch(error){ui.failure(form,error)}
    finally{controls.forEach(el=>el.disabled=false)}
  };
}
export function profile(ui){
  const actor=ui.state.actor,worker=actor.role==='worker';
  ui.dialog(actor.name,`<p>${worker?'Worker':'Customer'} in Shivaji Nagar</p>
   ${worker?row('edit-profile','Edit worker profile'):''}
   <a href="#bookings" class="option">${worker?'My work':'My bookings'}${icon('next',20)}</a>
   <a href="#terms" class="option">Terms${icon('next',20)}</a>
   ${row('help','Booking help')}${row('logout','Sign out')}`);
}
async function crop(file){
  if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>10*1024*1024)
    throw Error('Choose a JPG, PNG or WebP up to 10 MB.');
  const image=await createImageBitmap(file).catch(()=>null);
  if(!image)throw Error('Couldn’t read that image. Choose a different photo.');
  try{
    const canvas=document.createElement('canvas');
    const side=Math.min(image.width,image.height);
    canvas.width=canvas.height=Math.min(side,300);
    const ctx=canvas.getContext('2d');
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(image,(image.width-side)/2,(image.height-side)/2,side,side,0,0,canvas.width,canvas.height);
    return canvas.toDataURL('image/jpeg',.84);
  }finally{image.close()}
}
export function editProfile(ui){
  const w=ui.state.workers.find(item=>item.id===ui.state.actor.id);
  if(!w||ui.state.actor.role!=='worker')return;
  ui.dialog('Worker profile',`<form id="worker-profile">
    <div class="photo-edit">${avatar(w)}<div><strong>${esc(w.name)}</strong><small>${w.trade} · Shivaji Nagar</small>
      <input class="visually-hidden" type="file" accept="image/jpeg,image/png,image/webp" id="file" tabindex="-1" aria-label="Profile photo">
      <button type="button" class="text-link" id="choose-photo">Choose photo</button>
      <button type="button" class="text-link" id="remove-photo" ${w.photo?'':'hidden'}>Remove</button>
    </div></div>
    <label for="years">Years of experience</label>
    <input name="experience" id="years" type="number" min="0" max="60" inputmode="numeric" value="${w.experience??''}">
    <fieldset class="hours"><legend>Times you can work</legend>${Object.entries(windowLabel).map(([slot,label])=>`<label class="checkline"><input type="checkbox" name="hours" value="${slot}"${w.windows?.includes(slot)?' checked':''}>${label}</label>`).join('')}<small>You’re only offered work at these times. Jobs you’ve accepted don’t change.</small></fieldset>
    <label for="bio">About your work</label>
    <textarea name="bio" id="bio" rows="3" maxlength="500" placeholder="Specialities, tools and recent repairs">${esc(w.bio)}</textarea>
    <small>Customers see your photo, experience and description.</small>
    <label for="phone">Phone (optional)</label>
    <input id="phone" name="phone" type="tel" autocomplete="tel" maxlength="25" value="${esc(w.phone)}">
    <label class="checkline"><input type="checkbox" name="sharePhone" ${w.sharePhone?'checked':''}>Share my number with customers who see my profile</label>
    ${warning}<button type="submit" class="btn full">Save profile</button>
  </form>`);
  const form=ui.modal.querySelector('form'),find=s=>form.querySelector(s);
  let photo,version=0;
  const save=find('[type="submit"]');
  find('#choose-photo').onclick=()=>find('#file').click();
  find('#remove-photo').onclick=()=>{
    version++;photo=null;
    find('.portrait img')?.remove();find('#file').value='';
    find('#remove-photo').hidden=true;save.disabled=false;
  };
  find('#file').onchange=async e=>{
    const file=e.target.files[0];
    if(!file)return;
    const ticket=++version;
    save.disabled=true;
    try{
      const jpeg=await crop(file);
      if(ticket!==version)return;
      photo=jpeg;
      find('.portrait').outerHTML=avatar({...w,photo});
      find('#remove-photo').hidden=false;
      find('.error').hidden=true;
    }catch(error){ui.failure(form,error)}
    finally{if(ticket===version)save.disabled=false}
  };
  form.onsubmit=async e=>{
    e.preventDefault();
    if(save.disabled)return;
    const data=Object.fromEntries(new FormData(form));
    data.sharePhone=form.elements.sharePhone.checked;
    data.windows=new FormData(form).getAll('hours').join(',');delete data.hours;
    if(!data.windows)return ui.failure(form,Error('Choose at least one time you can work.'));
    save.disabled=true;
    try{
      await ui.mutate('command',{type:'profile',...data});
      if(photo!==undefined)await ui.mutate('photo',{photo});
      ui.draw(false);ui.notice('Profile saved.');
    }catch(error){ui.failure(form,error)}
    finally{save.disabled=false}
  };
}
