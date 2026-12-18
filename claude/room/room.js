const $=id=>document.getElementById(id);
const foods={leaf:['마음복숭아','다정'],tide:['지식열매','탐구'],fire:['불꽃열매','도전'],star:['상상열매','상상']};
let timer, end;
function celebrate(axis){
  if(!Object.hasOwn(foods,axis))return;
  const [food,stat]=foods[axis];
  const tag=$('feast');clearTimeout(timer);clearTimeout(end);
  const berry=$('berry');
  berry.style.setProperty('--fruit',({tide:'#64bfff',star:'#d599fa',fire:'#ff8a46',leaf:'#ff92b5'})[axis]);
  berry.hidden=false;
  $('pet').classList.add('bite');
  tag.hidden=false;tag.textContent='✦ '+food+' 준비 완료';
  timer=setTimeout(()=>{berry.hidden=true;tag.textContent='냠냠! '+stat+' +1';},1200);
  end=setTimeout(()=>{tag.hidden=true;$('pet').classList.remove('bite');},4200);
}
function draw(pet,look){
  const xp=pet?.xp||0;
  presentForm(pet,look??pet?.look);
  $('xp').textContent=xp+' XP';
  const step=pet?.progress||0;
  $('progress').textContent=step+' / 5';
  Array.from($('dots').children).forEach((e,i)=>e.classList.toggle('on',i<step));
  for(const id of Object.keys(foods))$(id).textContent=pet?.stats?.[id]||0;
  const meal=pet?.lastMeal;
  if(meal&&Object.hasOwn(foods,meal.axis)){
    const [food,stat]=foods[meal.axis];
    $('caption').textContent='지난 한 끼 · '+food+'를 먹고 '+stat+' +1';
  }else{
    $('caption').textContent=pet?.remaining?'부화까지 '+pet.remaining+' XP · 대화하며 알을 깨워 주세요.':'일하다 보면 어느새 열매가 익어요.';
    clearTimeout(timer);clearTimeout(end);
    $('feast').hidden=true;$('berry').hidden=true;$('pet').classList.remove('bite');
  }
}

// Greeting the pet is purely visual and cannot advance the next meal.
let greeting;
$('meadow').onclick=()=>{
  if(!$('feast').hidden||$('meadow').classList.contains('evolving'))return;
  clearTimeout(greeting);
  $('hearts').hidden=false;
  $('pet').classList.add('hop');
  greeting=setTimeout(()=>{$('hearts').hidden=true;$('pet').classList.remove('hop');},1250);
};
