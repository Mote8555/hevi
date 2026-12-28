(function(){const link=document.querySelector('link[rel~="icon"]')||document.createElement('link');link.rel='icon';link.type='image/png';link.href='assets/hevi.png';if(!link.parentNode)document.head.appendChild(link);})();
function filterCards(){const q=(document.getElementById('q')?.value||'').trim().toLowerCase();const cat=document.getElementById('cat')?.value||'';const cards=[...document.querySelectorAll('[data-item]')];let shown=0;cards.forEach(card=>{const text=(card.dataset.search||card.innerText).toLowerCase();const category=card.dataset.cat||'';const match=(!q||text.includes(q))&&(!cat||category===cat);card.style.display=match?'':'none';if(match)shown++;});const count=document.getElementById('count');if(count)count.textContent=shown+' matching categories';const empty=document.getElementById('empty');if(empty)empty.style.display=shown?'none':'block';}
const listingCategories={
  'heavy-construction-machinery':{label:'Heavy construction machinery',basePrice:26000,unsplashImage:'https://images.unsplash.com/photo-1768085091650-e8e89ef57b76?q=80&w=871&auto=format&fit=crop',pexelsImage:'https://images.pexels.com/photos/30751525/pexels-photo-30751525.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/yellow-excavator-at-urban-construction-site-30751525/',specs:(seed,index)=>[['Operating weight',`${12+((seed+index*3)%25)} tonnes`],['Capacity',`${(0.8+((seed+index)%8)*0.2).toFixed(1)} m³`]]},
  'concrete-equipment':{label:'Concrete equipment',basePrice:4500,unsplashImage:'https://images.unsplash.com/photo-1714562601537-59d75f2e7d3d?w=500&auto=format&fit=crop&q=60',pexelsImage:'https://images.pexels.com/photos/6082416/pexels-photo-6082416.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/worker-with-gas-mask-operating-concrete-mixer-6082416/',specs:(seed,index)=>[['Working capacity',`${250+((seed+index*2)%6)*50} L`],['Power source',index?'Petrol':'Electric'] ]},
  'power-tools':{label:'Power tools',basePrice:1800,unsplashImage:'https://images.unsplash.com/photo-1689935421853-cb23a0bc92e4?q=80&w=870&auto=format&fit=crop',pexelsImage:'https://images.pexels.com/photos/3877525/pexels-photo-3877525.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/yellow-and-black-cordless-hand-drill-3877525/',specs:(seed,index)=>[['Power rating',`${(1.2+((seed+index)%8)*0.3).toFixed(1)} kW`],['Supply',index?'230 V':'Cordless'] ]},
  'surveying-measuring-equipment':{label:'Surveying and measuring equipment',basePrice:3200,unsplashImage:'https://plus.unsplash.com/premium_photo-1683134342961-182d4ba368cb?q=80&w=870&auto=format&fit=crop',pexelsImage:'https://images.pexels.com/photos/36930873/pexels-photo-36930873.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/high-precision-construction-surveying-equipment-outdoors-36930873/',specs:(seed,index)=>[['Measurement range',`${300+((seed+index*4)%8)*100} m`],['Accuracy',`±${1+((seed+index)%4)} mm`]]},
  'generators-site-utilities':{label:'Generators and site utilities',basePrice:7200,unsplashImage:'https://images.unsplash.com/photo-1658260867231-535a1f7c98b9?w=500&auto=format&fit=crop&q=60',pexelsImage:'https://images.pexels.com/photos/32713414/pexels-photo-32713414.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/smiling-man-operating-a-portable-generator-outdoors-32713414/',specs:(seed,index)=>[['Rated output',`${8+((seed+index*5)%10)*5} kVA`],['Power / fuel',index?'Petrol':'Diesel'] ]},
  'road-construction-equipment':{label:'Road construction equipment',basePrice:14500,unsplashImage:'https://images.unsplash.com/photo-1783753444815-6ab77f9a2abc?q=80&w=687&auto=format&fit=crop',pexelsImage:'https://images.pexels.com/photos/29470165/pexels-photo-29470165.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/ace-asd-115-vibratory-soil-compactor-in-workshop-29470165/',specs:(seed,index)=>[['Working width',`${(1+((seed+index)%5)*0.5).toFixed(1)} m`],['Operating weight',`${3+((seed+index*2)%15)} tonnes`]]},
  'cutting-drilling-equipment':{label:'Cutting and drilling equipment',basePrice:2800,unsplashImage:'https://images.unsplash.com/photo-1524391797008-b14d75fc6d42?q=80&w=774&auto=format&fit=crop',pexelsImage:'https://images.pexels.com/photos/10133578/pexels-photo-10133578.jpeg?auto=compress&cs=tinysrgb&w=900',pexelsPage:'https://www.pexels.com/photo/a-man-wearing-orange-helmet-drilling-the-road-10133578/',specs:(seed,index)=>[['Power rating',`${(1.5+((seed+index)%7)*0.4).toFixed(1)} kW`],['Working capacity',`${40+((seed+index*3)%9)*10} mm`]]}
};
const listingLocations=['Nairobi','Thika','Ruiru','Kiambu'];
function titleFromSlug(slug){return slug.split('-').map(word=>word.charAt(0).toUpperCase()+word.slice(1)).join(' ');}
function trustedUnsplashImage(value){
  if(!value)return null;
  try{
    const url=new URL(value);
    if(url.protocol==='https:'&&['images.unsplash.com','plus.unsplash.com'].includes(url.hostname))return url.href;
  }catch(error){
    return null;
  }
  return null;
}
function getEquipmentRoute(params){
  const category=params.get('category')||'';
  const equipment=params.get('equipment')||'';
  if(!Object.prototype.hasOwnProperty.call(listingCategories,category)||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(equipment))return null;
  return{category,equipment,categoryLabel:listingCategories[category].label,equipmentLabel:titleFromSlug(equipment),imageUrl:trustedUnsplashImage(params.get('image'))||listingCategories[category].unsplashImage};
}
function buildDemoListings(route){
  const category=listingCategories[route.category];
  const seed=[...route.equipment].reduce((total,char)=>total+char.charCodeAt(0),0);
  const prefix=route.equipment.split('-').map(word=>word.charAt(0)).join('').toUpperCase().slice(0,3);
  return[0,1].map(index=>{
    const number=200+((seed+index*37)%700);
    const model=`${prefix}-${number}-${index?'B':'A'}`;
    return{
      id:`sample-${index+1}`,
      title:`${route.equipmentLabel} · Model ${model}`,
      model,
      reference:`DEMO-${prefix}-${index+1}`,
      supplier:`Example supplier ${index+1}`,
      location:listingLocations[(seed+index*2)%listingLocations.length],
      price:category.basePrice+((seed%7)*500)+(index*2500),
      availability:index?'Example: confirm dates':'Example: enquire for dates',
      imageUrl:index?category.pexelsImage:route.imageUrl,
      imageSource:index?'Pexels':'Unsplash',
      imageCredit:index?category.pexelsPage:route.imageUrl,
      specs:category.specs(seed,index)
    };
  });
}
function createTextElement(tag,className,text){
  const element=document.createElement(tag);
  if(className)element.className=className;
  element.textContent=text;
  return element;
}
function equipmentListingsUrl(route){
  const params=new URLSearchParams({equipment:route.equipment,category:route.category,image:route.imageUrl});
  return`equipment-listings.html?${params.toString()}`;
}
function attachEquipmentImagesToLinks(){
  document.querySelectorAll('a[href^="equipment-listings.html?equipment="]').forEach(link=>{
    const image=link.querySelector('img');
    const imageUrl=trustedUnsplashImage(image&&image.src);
    if(!imageUrl)return;
    const url=new URL(link.href,location.href);
    url.searchParams.set('image',imageUrl);
    link.href=url.href;
  });
}
function renderEquipmentListings(){
  const grid=document.getElementById('listing-grid');
  if(!grid)return;
  const route=getEquipmentRoute(new URLSearchParams(location.search));
  const status=document.getElementById('listing-status');
  const error=document.getElementById('listing-error');
  if(!route){
    status.textContent='';
    error.hidden=false;
    error.textContent='Choose an equipment type from a category page to view its listings.';
    return;
  }
  document.title=`${route.equipmentLabel} listings | hevi hevi`;
  document.getElementById('listing-category-crumb').textContent=route.categoryLabel;
  document.getElementById('listing-equipment-crumb').textContent=route.equipmentLabel;
  document.getElementById('listing-heading').textContent=`Available ${route.equipmentLabel}`;
  document.getElementById('listing-intro').textContent=`Compare example ${route.equipmentLabel.toLowerCase()} listings. Select a unit to view its details.`;
  document.getElementById('listing-back').href=`${route.category}.html`;
  status.textContent='2 example listings';
  buildDemoListings(route).forEach(listing=>{
    const card=document.createElement('article');
    card.className='card listing-card';
    const visual=document.createElement('div');
    visual.className='listing-visual';
    const image=document.createElement('img');
    image.src=listing.imageUrl;
    image.alt=`Example ${route.equipmentLabel} unit`;
    image.loading='lazy';
    image.decoding='async';
    visual.append(image,createTextElement('span','listing-demo-label','DEMO UNIT'));
    const content=document.createElement('div');
    content.className='pad';
    content.append(createTextElement('span','tag','Illustrative listing'));
    content.append(createTextElement('h2','listing-title',listing.title));
    content.append(createTextElement('p','muted listing-supplier',listing.supplier));
    const specs=document.createElement('ul');
    specs.className='listing-specs';
    listing.specs.forEach(([label,value])=>{
      const spec=document.createElement('li');
      spec.append(createTextElement('span','',label));
      spec.append(createTextElement('b','',value));
      specs.append(spec);
    });
    content.append(specs);
    content.append(createTextElement('p','meta',`Location: ${listing.location}`));
    content.append(createTextElement('p','availability',listing.availability));
    const row=document.createElement('div');
    row.className='row';
    row.append(createTextElement('span','price',`KES ${listing.price.toLocaleString('en-KE')} / day · example`));
    const link=createTextElement('a','','View details ↗');
    link.href=`equipment-details.html?${new URLSearchParams({equipment:route.equipment,category:route.category,listing:listing.id,image:route.imageUrl}).toString()}`;
    link.className='listing-detail-link';
    row.append(link);
    content.append(row);
    const credit=createTextElement('a','listing-image-credit',`Photo: ${listing.imageSource}`);
    credit.href=listing.imageCredit;
    credit.target='_blank';
    credit.rel='noopener noreferrer';
    content.append(credit);
    card.append(visual,content);
    grid.append(card);
  });
}
function renderEquipmentDetails(){
  if(!document.getElementById('detail-title'))return;
  const params=new URLSearchParams(location.search);
  if(!params.has('equipment')&&!params.has('category')&&!params.has('listing'))return;
  const route=getEquipmentRoute(params);
  const listingId=params.get('listing');
  const listings=route?buildDemoListings(route):[];
  const listing=listings.find(item=>item.id===listingId);
  if(!route||!listing){
    const error=createTextElement('p','notice','This example listing could not be found. Return to the equipment category and choose a listing.');
    const main=document.querySelector('main');
    main.insertBefore(error,main.querySelector('.detail'));
    return;
  }
  document.title=`${listing.title} | hevi hevi`;
  document.getElementById('detail-breadcrumb').textContent=listing.title;
  document.getElementById('detail-category').textContent=`${route.categoryLabel} · ${listing.reference}`;
  document.getElementById('detail-title').textContent=listing.title;
  document.getElementById('detail-location').textContent=`${listing.location} · ${listing.supplier}`;
  document.getElementById('detail-price').textContent=`KES ${listing.price.toLocaleString('en-KE')}`;
  document.getElementById('detail-availability').textContent=listing.availability;
  document.getElementById('detail-description').textContent=`Illustrative ${route.equipmentLabel.toLowerCase()} listing, model ${listing.model}. Confirm specifications, condition, availability, delivery, and final price directly with the supplier.`;
  const detailImage=document.getElementById('mainimage');
  detailImage.src=listing.imageUrl;
  detailImage.alt=`Example ${route.equipmentLabel} unit`;
  const specs=document.getElementById('detail-specs');
  specs.replaceChildren();
  [['Equipment type',route.equipmentLabel],['Model',listing.model],['Listing reference',listing.reference],...listing.specs,['Hire unit','Per day (example)'],['Delivery','Ask supplier'],['Operator','Confirm with supplier'],['Availability','Must be confirmed']].forEach(([label,value])=>{
    const row=document.createElement('div');
    row.className='spec';
    row.append(createTextElement('span','',label),createTextElement('b','',value));
    specs.append(row);
  });
  document.getElementById('detail-supplier').textContent=listing.supplier;
  document.getElementById('enquiry-equipment').value=listing.title;
  const listingUrl=equipmentListingsUrl(route);
  const link=createTextElement('a','','← Back to listings');
  link.href=listingUrl;
  link.className='detail-listing-back';
  document.querySelector('.crumb').append(document.createTextNode(' / '),link);
}
function initializeHeroSlideshow(){
  const slideshow=document.getElementById('hero-slideshow');
  if(!slideshow)return;
  const slides=[...document.querySelectorAll('article[data-item]')].map(card=>{
    const link=card.querySelector('a[href^="equipment-listings.html?equipment="]');
    const image=link&&link.querySelector('img');
    const title=card.querySelector('h3');
    if(!link||!image||!title)return null;
    return{image:image.src,alt:image.alt,title:title.textContent.trim(),href:link.href};
  }).filter(Boolean);
  if(!slides.length)return;
  const heroImage=document.getElementById('hero-image');
  const title=document.getElementById('hero-slide-title');
  const link=document.getElementById('hero-slide-link');
  const indicators=document.getElementById('hero-indicators');
  const toggle=document.getElementById('hero-toggle');
  const previous=document.getElementById('hero-previous');
  const next=document.getElementById('hero-next');
  if(!heroImage||!indicators)return;
  let activeIndex=0;
  let timer=null;
  let transitionTimer=null;
  let paused=window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const indicatorButtons=slides.map((slide,index)=>{
    const button=createTextElement('button','','');
    button.type='button';
    button.className='hero-indicator';
    button.setAttribute('aria-label',`Show image ${index+1}: ${slide.title}`);
    button.addEventListener('click',()=>showSlide(index));
    indicators.append(button);
    return button;
  });
  function showSlide(index,animate=true){
    activeIndex=(index+slides.length)%slides.length;
    const slide=slides[activeIndex];
    if(transitionTimer)window.clearTimeout(transitionTimer);
    if(animate)heroImage.classList.add('is-fading');
    const update=()=>{
      heroImage.src=slide.image;
      heroImage.alt=slide.alt;
      if(title)title.textContent=slide.title;
      if(link)link.href=slide.href;
      indicatorButtons.forEach((button,buttonIndex)=>{
        button.setAttribute('aria-current',buttonIndex===activeIndex?'true':'false');
      });
      heroImage.classList.remove('is-fading');
    };
    if(animate)transitionTimer=window.setTimeout(update,180);
    else update();
  }
  function stopTimer(){
    if(timer){
      window.clearInterval(timer);
      timer=null;
    }
  }
  function startTimer(){
    if(!paused&&!timer&&slides.length>1)timer=window.setInterval(()=>showSlide(activeIndex+1),5000);
  }
  if(previous)previous.addEventListener('click',()=>showSlide(activeIndex-1));
  if(next)next.addEventListener('click',()=>showSlide(activeIndex+1));
  if(toggle){
    toggle.addEventListener('click',()=>{
      paused=!paused;
      toggle.textContent=paused?'Play':'Pause';
      toggle.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');
      if(paused)stopTimer();
      else startTimer();
    });
  }
  slideshow.addEventListener('mouseenter',stopTimer);
  slideshow.addEventListener('mouseleave',startTimer);
  slideshow.addEventListener('focusin',stopTimer);
  slideshow.addEventListener('focusout',event=>{
    if(!slideshow.contains(event.relatedTarget))startTimer();
  });
  showSlide(0,false);
  if(toggle){
    toggle.textContent=paused?'Play':'Pause';
    toggle.setAttribute('aria-label',paused?'Play slideshow':'Pause slideshow');
  }
  startTimer();
}
document.addEventListener('DOMContentLoaded',()=>{
  attachEquipmentImagesToLinks();
  const params=new URLSearchParams(location.search);
  const q=document.getElementById('q');
  const cat=document.getElementById('cat');
  if(q&&params.has('q'))q.value=params.get('q');
  if(cat&&params.has('category')){
    const wanted=params.get('category').toLowerCase();
    const option=[...cat.options].find(o=>o.value.toLowerCase()===wanted||o.text.toLowerCase()===wanted);
    if(option)cat.value=option.value;
  }
  if(q||cat)filterCards();
  renderEquipmentListings();
  renderEquipmentDetails();
  initializeHeroSlideshow();
});