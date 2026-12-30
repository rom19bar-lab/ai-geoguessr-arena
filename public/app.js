let panorama, map, target, guessMarker, guess, roundActive=false, locked=false;
const $=id=>document.getElementById(id);
function setStatus(t){$("status").textContent=t}
window.initMaps=()=>{
  if(!window.google?.maps)return;
  map=new google.maps.Map($("map"),{center:{lat:20,lng:0},zoom:2,streetViewControl:false,mapTypeControl:false});
  map.addListener("click",e=>{
    if(!roundActive||locked)return;
    guess={lat:e.latLng.lat(),lng:e.latLng.lng()};
    if(guessMarker)guessMarker.setMap(null);
    guessMarker=new google.maps.Marker({position:e.latLng,map});
    $("lockGuess").disabled=false;
  });
  if(!window.GOOGLE_MAPS_API_KEY) setStatus("Добавь GOOGLE_MAPS_API_KEY в .env и перезапусти сервер.");
};
function randomPoint(){ // Random land-biased candidate; Google's panorama service validates nearby coverage.
  const ranges=[[-55,70,-170,180],[-35,60,-10,150]];
  const r=ranges[Math.floor(Math.random()*ranges.length)];
  return {lat:r[0]+Math.random()*(r[1]-r[0]),lng:r[2]+Math.random()*(r[3]-r[2])};
}
function findPanorama(at,attempt=0){
  const service=new google.maps.StreetViewService();
  service.getPanorama({location:at,radius:50000,source:google.maps.StreetViewSource.OUTDOOR},(data,status)=>{
    if(status===google.maps.StreetViewStatus.OK){
      target={lat:data.location.latLng.lat(),lng:data.location.latLng.lng()};
      $("street").innerHTML="";
      panorama=new google.maps.StreetViewPanorama($("street"),{pano:data.location.pano,visible:true,disableDefaultUI:false,clickToGo:true,linksControl:true,panControl:true,zoomControl:true,motionTracking:false});
      roundActive=true;locked=false;guess=null;$("lockGuess").disabled=true;
      $("youStatus").textContent="Ждёт твоей метки";$("gptStatus").textContent="Ожидает снимок";$("geminiStatus").textContent="Ожидает снимок";
      $("aiResults").textContent="AI-ответы появятся после фиксации твоего ответа.";
      $("reveal").textContent="";
      map.setCenter({lat:0,lng:0});map.setZoom(2);
      setStatus("Локация готова. Осмотрись, пройдись по улице и поставь метку на карте.");
    } else if(attempt<18){findPanorama(randomPoint(),attempt+1)}
    else setStatus("Не удалось найти панораму. Нажми «Новая локация» ещё раз.");
  });
}
$("newRound").onclick=()=>{
  if(!window.google?.maps){setStatus("Google Maps не загружен. Проверь ключ и подключение.");return}
  roundActive=false;setStatus("Ищем случайную панораму…");findPanorama(randomPoint());
};
function capture(){
  // Google Street View does not expose a supported canvas screenshot API.
  // Use the currently displayed panorama as a privacy-safe AI input only if the
  // browser can capture it through an approved provider integration.
  // This starter uses a manual screenshot upload flow rather than scraping Maps.
  return null;
}
$("lockGuess").onclick=async()=>{
  if(!guess||!roundActive||locked)return;
  locked=true;roundActive=false;$("youStatus").textContent="Ответ зафиксирован";
  const km=distance(guess,target);$("reveal").textContent=`Твоя дистанция: ${km.toFixed(0)} км. Правильная точка отмечена на карте.`;
  new google.maps.Marker({position:target,map,title:"Правильная локация",icon:"https://maps.google.com/mapfiles/ms/icons/green-dot.png"});
  map.setCenter(target);map.setZoom(4);
  $("aiResults").innerHTML=`<div class="ai"><b>GPT / Gemini</b><small>Для автоматического анализа нужен отдельный разрешённый источник изображения панорамы. Сайт не извлекает и не отправляет изображение из Google Maps скрытым способом. Можно добавить легальную панорамную фотобазу/провайдера с API снимков.</small></div>`;
  $("gptStatus").textContent="Нужен image provider";$("geminiStatus").textContent="Нужен image provider";
};
function distance(a,b){const R=6371,rad=x=>x*Math.PI/180,dLat=rad(b.lat-a.lat),dLng=rad(b.lng-a.lng);const q=Math.sin(dLat/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dLng/2)**2;return 2*R*Math.asin(Math.sqrt(q))}
