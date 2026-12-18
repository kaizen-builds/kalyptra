/* round 5: mobile menu + app preview */
(function(){
  var nav=document.querySelector('.nav'),bg=document.querySelector('.nav-burger');
  if(nav&&bg){
    function set(o){nav.classList.toggle('is-open',o);bg.setAttribute('aria-expanded',o);bg.setAttribute('aria-label',o?'Close menu':'Open menu')}
    bg.addEventListener('click',function(){set(!nav.classList.contains('is-open'))});
    document.querySelectorAll('.nav-sheet a').forEach(function(a){a.addEventListener('click',function(){set(false)})});
    document.addEventListener('keydown',function(e){if(e.key==='Escape')set(false)});
    document.addEventListener('click',function(e){if(!nav.contains(e.target))set(false)});
  }

  var app=document.getElementById('inside');if(!app)return;
  var views=[].slice.call(app.querySelectorAll('.p-v')),tabs=[].slice.call(app.querySelectorAll('[data-s]')),cur=0;
  var wait=function(ms){return new Promise(function(r){setTimeout(r,ms)})};
  function go(n){if(n===cur)return;views.forEach(function(v,i){v.classList.toggle('on',i===n);v.classList.toggle('back',i<n)});tabs.forEach(function(b){b.setAttribute('aria-selected',+b.dataset.s===n)});cur=n}
  tabs.forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.s)})});
  app.querySelectorAll('[data-to]').forEach(function(b){b.addEventListener('click',function(){go(+b.dataset.to)})});

  var bal=document.getElementById('p-bal'),rv=document.getElementById('p-rv');
  rv.addEventListener('click',function(){rv.textContent=bal.classList.toggle('veil')?'Unveil':'Hide'});

  var amt=250,amtEl=document.getElementById('p-amt');
  app.querySelectorAll('[data-add]').forEach(function(b){b.addEventListener('click',function(){amt=Math.max(0,amt+ +b.dataset.add);amtEl.textContent=amt.toLocaleString('en-US')})});
  document.getElementById('p-send').addEventListener('click',async function(){var b=this;if(b.disabled)return;b.disabled=true;var st=[].slice.call(document.getElementById('p-sp').children);st.forEach(function(d){d.className=''});
    for(var i=0;i<st.length;i++){st[i].className='run';await wait(600);st[i].className='done'}
    b.textContent='Sent · amount sealed';await wait(1800);b.textContent='Send privately';b.disabled=false});

  var crew=[['Ryan Cooper','1,200.00'],['Emily Parker','950.00'],['Marcus Reed','1,100.00'],['Sarah Mitchell','650.00']],pl=document.getElementById('p-pl');
  pl.innerHTML=crew.map(function(c){return '<div class="p-li"><span>'+c[0]+'</span><span class="mono" data-a="'+c[1]+'">'+c[1]+'</span></div>'}).join('');
  document.getElementById('p-run').addEventListener('click',async function(){var b=this;if(b.disabled)return;b.disabled=true;var cs=[].slice.call(pl.querySelectorAll('[data-a]')),pm=document.getElementById('p-pm'),pt=document.getElementById('p-pt');
    cs.forEach(function(c){c.textContent=c.dataset.a});pm.style.width='0';
    for(var i=0;i<cs.length;i++){await wait(480);cs[i].textContent='sealed ✓';pm.style.width=(i+1)*25+'%';pt.textContent='Paid '+(i+1)+' of 4'}
    pt.textContent='Done · explorer sees no amounts';b.textContent='Run again';b.disabled=false});

  var sl=document.getElementById('p-sl'),ok=document.getElementById('p-ok');
  sl.addEventListener('input',function(){document.getElementById('p-thr').textContent=(+sl.value).toLocaleString('en-US')+' USDC';ok.classList.remove('on')});
  document.getElementById('p-prv').addEventListener('click',function(){var v=+sl.value;ok.textContent=v<=4820?'Proof sent. Your lender sees "yes", not 4,820.':'They would see "no". You hold less than '+v.toLocaleString('en-US')+'.';ok.classList.add('on')});
})();
