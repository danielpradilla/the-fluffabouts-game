'use strict';

const $ = selector => document.querySelector(selector);
const art = (name, cls = '') => `<img class="${cls}" src="art/${name}.webp" alt="">`;
const icon = (id, cls = '') => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const pals = [
  { id: 'rosie', name: 'Rosie', size: 23, animal: 'bunny', seatedRatio: 964 / 556 },
  { id: 'biscuit', name: 'Biscuit', size: 20.7, animal: 'bear', seatedRatio: 967 / 720 },
  { id: 'pip', name: 'Pip', size: 14.8, animal: 'duckling', seatedRatio: 921 / 671 },
  { id: 'sprout', name: 'Sprout', size: 19, animal: 'dinosaur', seatedRatio: 955 / 730 }
];
const rooms = [
  { id: 'playroom', name: 'Playroom', secret: 'Call a toy parade', home: [28, 61], stars: [[16, 78], [65, 55], [86, 74]] },
  { id: 'lounge', name: 'Living room', secret: 'Bounce on the sofa', home: [72, 60], stars: [[14, 75], [35, 54], [82, 79]] },
  { id: 'bathroom', name: 'Bathroom', secret: 'Blow bubbles', home: [27, 60], stars: [[17, 74], [66, 55], [85, 79]] },
  { id: 'fort', name: 'Pillow fort', secret: 'Wake the fireflies', home: [28, 61], stars: [[17, 77], [63, 58], [82, 74]] },
  { id: 'garden', name: 'Backyard', secret: 'Call the butterflies', home: [72, 60], stars: [[17, 74], [35, 56], [84, 78]] }
];
const rides = [
  { id: 'walk', name: 'Walk', speed: .72 },
  { id: 'car', name: 'Drive', speed: 1.15 },
  { id: 'boat', name: 'Sail', speed: .9 },
  { id: 'plane', name: 'Fly', speed: 1.3 }
];
const dreams = { rainbow: 'Where does the rainbow end?', bubbles: 'What lives under the bubbles?', moon: 'Who lives on the moon?' };
const player = { el: $('#player') };
const friend = { el: $('#friend') };
const keys = new Set();
const playRoom = $('#house');
const world = $('#world');
const magic = $('#magic');
const dialog = $('#wish');
let chosen = pals[1], room = rooms[0], ride = rides[0];
let target, together, celebrating, frame, lastTime, nextTrail, noticeTimer;
let hunt;
const starTotal = rooms.reduce((sum, scene) => sum + scene.stars.length, 0);
const allFound = () => rooms.every(scene => scene.found.size === scene.stars.length);

// Only the toys and discoveries stay in this browser. Storage can be disabled.
const saveKey = 'the-fluffabouts:1';
function saveProgress() {
  const discoveries = {};
  for (const scene of rooms) discoveries[scene.id] = { stars: [...scene.found], wish: scene.wish };
  try {
    localStorage.setItem(saveKey, JSON.stringify({ pal: chosen.id, room: room.id, discoveries }));
  } catch (error) {
    if (!(error instanceof DOMException)) throw error;
  }
}
function loadProgress() {
  let saved;
  try {
    saved = JSON.parse(localStorage.getItem(saveKey));
  } catch (error) {
    if (!(error instanceof DOMException || error instanceof SyntaxError)) throw error;
  }
  chosen = pals.find(p => p.id === saved?.pal) || chosen;
  room = rooms.find(scene => scene.id === saved?.room) || room;
  for (const scene of rooms) {
    const data = saved?.discoveries?.[scene.id];
    scene.found = new Set();
    if (!Array.isArray(data?.stars)) continue;
    scene.stars.forEach((_, i) => { if (data.stars.includes(i)) scene.found.add(i); });
    if (scene.found.size === scene.stars.length && Object.hasOwn(dreams, data.wish)) scene.wish = data.wish;
  }
}
loadProgress();
const selectPal = (pal, button) => {
  chosen = pal;
  for (const option of $('#pals').children) option.setAttribute('aria-pressed', option === button);
  sounds.play(pal.id);
  hop(button.querySelector('img'));
};
for (const [i, pal] of pals.entries()) {
  // Keep both poses ready for an interrupted step or a change of ride.
  pal.walk = new Image();
  pal.walk.src = `art/${pal.id}-walk.webp`;
  pal.sit = new Image();
  pal.sit.src = `art/${pal.id}-sit.webp`;
  const button = document.createElement('button');
  button.className = 'pal';
  button.style.setProperty('--size', pal.size);
  button.style.setProperty('--delay', `${-.79 * i}s`);
  button.setAttribute('aria-label', `${pal.name} the ${pal.animal}`);
  button.setAttribute('aria-pressed', chosen === pal);
  button.innerHTML = `<span class="portrait">${art(pal.id)}${icon('twinkle', 'glint').repeat(4)}</span><span class="tag">${icon('check')}${pal.name}</span>`;
  button.onclick = () => selectPal(pal, button);
  $('#pals').append(button);
}

function hop(el) {
  if (reduced.matches) return;
  el.animate([
    { transform: 'scale(1.05,.94)' }, { transform: 'translateY(-13%) rotate(-5deg)' },
    { transform: 'scale(1.06,.92)' }, { transform: 'scale(1)' }
  ], { duration: 480, easing: 'ease-out' });
}

function vehicle(item, pal) {
  const crown = pal === chosen && allFound() ? art('crown', 'crown') : '';
  if (item.id === 'walk') {
    if (!pal) return icon('paw');
    return `<span class="walker" style="--sprite:url('${pal.walk.src}');--legs:url('${pal.sit.src}')"><span class="body">${crown}</span></span>`;
  }
  const back = art(item.id + '-back');
  const rider = pal ? `${back}<span class="seat" style="--ratio:${pal.seatedRatio}">${art(pal.id, 'plush')}${crown}</span>` : '';
  return `<span class="vehicle ${item.id}">${rider}<span class="chassis">${pal ? art(item.id) : back}</span></span>`;
}

for (const item of rides) {
  const button = document.createElement('button');
  button.setAttribute('aria-label', item === rides[0] ? 'Walk' : `${item.name} a ${item.id}`);
  button.innerHTML = vehicle(item) + item.name;
  button.onclick = () => {
    stop();
    sounds.play(item.id);
    if (item === ride) return;
    ride = item;
    drawPlayers(together);
    if (together) run();
    burst(player, item === rides[2] ? 'bubble' : 'star', 5);
  };
  $('#rides').append(button);
}
const seekButton = document.createElement('button');
seekButton.id = 'seek';
seekButton.onclick = () => setHunt(!hunt);
$('#rides').append(seekButton);
$('#carIcon').innerHTML = vehicle(rides[1]);

function adjacent(offset) {
  return rooms[(rooms.indexOf(room) + offset + rooms.length) % rooms.length];
}
function enter(scene) {
  stop();
  if (scene === room) together = false;
  room = scene;
  celebrating = false;
  lastTime = 0;
  nextTrail = 0;
  $('#choose').hidden = true;
  playRoom.hidden = false;
  $('#room').style.backgroundImage = `url('art/${scene.id}.webp')`;
  $('#place').textContent = scene.name;
  playRoom.dataset.room = scene.id;
  $('#surprise').setAttribute('aria-label', scene.secret);
  $('#visitors').replaceChildren();
  $('#change').innerHTML = art(chosen.id);
  $('#message').hidden = true;
  $('#effects').replaceChildren();
  player.pal = chosen;
  const partner = 1 + rooms.indexOf(room) % (pals.length - 1);
  if (!together) friend.pal = pals[(pals.indexOf(chosen) + partner) % pals.length];
  friend.el.hidden = $('#surprise').hidden = Boolean(hunt);
  seekButton.innerHTML = hunt ? `${icon('cross')}Stop` : `${art('seek')}<span><span class="long">Hide &amp; </span>Seek</span>`;
  seekButton.setAttribute('aria-label', hunt ? 'Stop hide-and-seek' : 'Play hide-and-seek');
  player.x = 50;
  player.y = 76;
  [friend.x, friend.y] = scene.home;
  for (const actor of [player, friend]) actor.el.classList.remove('left');
  for (const dir of [-1, 1]) {
    const door = dir < 0 ? $('#leftDoor') : $('#rightDoor');
    const destination = adjacent(dir);
    door.innerHTML = `${art(destination.id, 'preview')}${art('door', 'frame')}<span>${icon('arrow')}${destination.name}</span>`;
    door.setAttribute('aria-label', `Go through to the ${destination.name}`);
    door.onclick = () => nextRoom(dir);
  }
  showActions(false);
  drawPlayers();
  if (together) follow();
  $('#stars').replaceChildren();
  $('#hidingSpots').replaceChildren();
  if (hunt) showHidingSpots();
  else room.stars.forEach(([x, y], i) => {
    if (room.found.has(i)) return;
    const star = document.createElement('button');
    star.className = 'star';
    star.setAttribute('aria-label', `Catch star ${i + 1}`);
    star.style.left = x + '%';
    star.style.top = y + '%';
    star.style.animationDelay = -i * .59 + 's';
    star.innerHTML = art('sunny') + icon('twinkle');
    star.onclick = () => go(x, y);
    star.id = 'star' + i;
    $('#stars').append(star);
  });
  updateMeter();
  decorate();
  saveProgress();
  if (!hunt && room.id === 'garden') say('Tap the grass to grow flowers!');
}

function drawPlayers(includeFriend = true) {
  rides.forEach((item, i) => $('#rides').children[i].setAttribute('aria-pressed', ride === item));
  for (const actor of includeFriend ? [friend, player] : [player]) {
    const buddy = actor === friend;
    const item = !buddy || together ? ride : rides[0];
    const pal = actor.pal;
    rest(actor);
    actor.turn = 0;
    actor.el.style.setProperty('--size', pal.size);
    actor.el.dataset.ride = item.id;
    actor.el.setAttribute('aria-label', buddy ? `Play with ${pal.name}` : `Say hello as ${pal.name}`);
    actor.el.innerHTML = `<span class="figure">${vehicle(item, pal)}</span>` +
      (buddy && !together ? `<span class="hello">${art('heart')}</span>` : '');
    moveTo(actor, actor.x, actor.y);
  }
}

function starsFor(scene) {
  return scene.stars.map((_, i) => art('star', i < scene.found.size ? '' : 'empty')).join('');
}
function updateMeter() {
  $('#mapButton').classList.toggle('guide', Boolean(hunt && !hunt.some(h => h.scene === room && !h.found)));
  if (hunt) {
    const found = hunt.filter(h => h.found).length;
    $('#meter').innerHTML = hunt.map(h => `<span>${art(h.pal.id)}${h.found ? icon('check') : ''}</span>`).join('');
    $('#meter').setAttribute('aria-label', `${found} of ${hunt.length} friends found. Get a hint`);
    return;
  }
  const count = room.found.size;
  $('#meter').innerHTML = starsFor(room);
  $('#meter').setAttribute('aria-label', count === 3 ? 'Make a wish' : `${count} of 3 stars. Show where to go`);
}

function showActions(visible) {
  $('#actions').hidden = !visible;
  $('#rides').hidden = visible;
  $('#team span').textContent = together ? 'Stay here' : 'Follow me';
}

function say(text) {
  clearTimeout(noticeTimer);
  $('#message').textContent = text;
  $('#message').hidden = false;
  noticeTimer = setTimeout(() => { $('#message').hidden = true; }, 3500);
}

// Play the same hip and knee sequence in either direction, including mid-fold.
const sitDuration = 300, standDuration = 200;
const poses = Array.from({ length: 16 }, (_, i) => ({ '--bend': String(i / 15), '--row': `${i * 100 / 15}%` }));
for (const actor of [player, friend]) {
  actor.posture = actor.el.animate(poses, { duration: sitDuration, easing: 'cubic-bezier(.36,.22,.59,.78)', fill: 'both' });
  actor.posture.finish();
}

function setSeated(actor, seated) {
  const motion = actor.posture;
  const rate = seated ? 1 : -sitDuration / standDuration;
  if (motion.playbackRate === rate) return;
  motion.playbackRate = rate;
  if (reduced.matches || motion.currentTime === (seated ? sitDuration : 0)) motion.finish();
  else motion.play();
}

function rest(actor) {
  actor.vx = actor.vy = actor.stride = 0;
  actor.el.classList.remove('moving');
  setSeated(actor, true);
}

function stop() {
  keys.clear();
  target = null;
  cancelAnimationFrame(frame);
  frame = 0;
  rest(player);
  rest(friend);
}

function bounds(actor) {
  const mode = actor.el.dataset.ride;
  const aspect = innerHeight / innerWidth;
  const side = mode === 'walk' ? Math.min(13, 11 * aspect) : Math.min(18, 17 * aspect);
  return [side, mode === 'plane' ? Math.min(40, 20 + 20 / aspect) : 48];
}
function moveTo(actor, x, y) {
  const [side, top] = bounds(actor);
  actor.x = clamp(x, side, 100 - side);
  actor.y = clamp(y, top, 80);
  actor.el.style.translate = `calc(${actor.x}vw - 50%) calc(${actor.y}dvh - 100%)`;
  actor.el.style.zIndex = Math.round(actor.y * 10);
  actor.el.style.scale = .83 + (actor.y - 40) / 220;
}

function go(x, y, play = false) {
  if (celebrating) return;
  if (!$('#actions').hidden) showActions(false);
  const [side, top] = bounds(player);
  target = { x: clamp(x, side, 100 - side), y: clamp(y, top, 80), play };
  run();
}

function run() {
  if (frame) return;
  lastTime = performance.now();
  frame = requestAnimationFrame(tick);
}

// Advance the gait and wheels by actual travel, not time spent holding a key.
function animateTravel(actor, distance, pace) {
  const figure = actor.el.firstElementChild;
  if (!actor.el.classList.contains('moving')) {
    for (const animation of figure.getAnimations()) animation.cancel();
    actor.el.classList.add('moving');
  }
  if (Math.abs(actor.vx) > pace * .05) actor.el.classList.toggle('left', actor.vx < 0);
  if (ride.id === 'walk') {
    const before = actor.stride;
    actor.stride += distance / (pace * .17);
    if (actor === player && Math.floor(actor.stride) !== Math.floor(before)) sounds.play('step', .86 + Math.random() * .28);
    if (reduced.matches) return;
    const phase = actor.stride * Math.PI;
    const weight = Math.min(1, Math.hypot(actor.vx, actor.vy) / (pace * .6));
    figure.style.setProperty('--swing', Math.sin(phase) * weight);
    figure.style.setProperty('--reach', -Math.cos(phase) * actor.vx / pace);
  } else if (ride.id === 'car' && !reduced.matches) {
    const wheel = Math.min(innerHeight * .32, innerWidth * .37) * .265 * actor.el.style.scale;
    actor.turn = (actor.turn + distance / (Math.PI * wheel)) % 1;
    figure.style.setProperty('--turn', `${actor.turn}turn`);
  }
}

// Accelerate toward the requested velocity, braking in time to land on a tap.
function step(actor, x, y, dt, keyboard = false) {
  const dx = (x - actor.x) * innerWidth / 100, dy = (y - actor.y) * innerHeight / 100;
  const distance = Math.hypot(dx, dy);
  if (!actor.vx && !actor.vy) {
    if (distance < .5) {
      setSeated(actor, true);
      return true;
    }
    if (ride.id === 'walk') {
      setSeated(actor, false);
      if (actor.posture.currentTime > 0) return false;
    }
  }
  const pace = ride.speed * Math.max(innerWidth, innerHeight * .7);
  const acceleration = pace / (ride.id === 'walk' ? .065 : .105);
  // Brake at half the starting acceleration so the last few frames ease in.
  const rate = distance ? Math.min(pace / distance, Math.sqrt(acceleration / distance)) : 0;
  const ax = dx * rate - actor.vx, ay = dy * rate - actor.vy;
  const gain = Math.min(1, acceleration * dt / (Math.hypot(ax, ay) || 1));
  actor.vx += ax * gain;
  actor.vy += ay * gain;
  const arrived = !keyboard && distance <= Math.max(.5, Math.hypot(actor.vx, actor.vy) * dt);
  const oldX = actor.x, oldY = actor.y;
  moveTo(actor, arrived ? x : oldX + actor.vx * dt * 100 / innerWidth,
                arrived ? y : oldY + actor.vy * dt * 100 / innerHeight);
  if (actor.x === oldX) actor.vx = 0;
  if (actor.y === oldY) actor.vy = 0;
  if (arrived || (!actor.vx && !actor.vy)) rest(actor);
  else animateTravel(actor, Math.hypot((actor.x - oldX) * innerWidth, (actor.y - oldY) * innerHeight) / 100, pace);
  return arrived;
}

function follow(dt) {
  const spacing = Math.min(32, innerHeight / innerWidth * (ride === rides[0] ? 19 : 34));
  const [edge, top] = bounds(friend);
  const left = player.el.classList.contains('left');
  const side = player.x < spacing + edge || (player.x < 100 - edge - spacing && left) ? 1 : -1;
  const x = player.x + spacing * side, y = Math.max(top, player.y - 3);
  if (dt === undefined) return moveTo(friend, x, y);
  const following = !step(friend, x, y, dt);
  friend.el.classList.toggle('left', left);
  return following;
}
function tick(now) {
  frame = 0;
  const dt = clamp((now - lastTime) / 1000, 0, .05);
  lastTime = now;
  const x = player.x, y = player.y;
  let interact = false;
  if (!target) {
    const [edge, top] = bounds(player);
    const dx = Number(keys.has('right') && x < 100 - edge) - Number(keys.has('left') && x > edge);
    const dy = Number(keys.has('down') && y < 80) - Number(keys.has('up') && y > top);
    step(player, x + dx * 100, y + dy * 100 * innerWidth / innerHeight, dt, true);
  } else if (step(player, target.x, target.y, dt)) {
    interact = target.play;
    target = null;
  }
  const moving = x !== player.x || y !== player.y;
  if (moving && ride.id !== 'walk' && now > nextTrail) {
    nextTrail = now + 115;
    particle(ride.id === 'boat' ? 'bubble' : 'cloud', x, y, (x - player.x) * 2, -2, 55);
  }
  const following = together && !target?.play && !interact && follow(dt);
  if (!hunt) for (const [i, [sx, sy]] of room.stars.entries()) {
    if (room.found.has(i)) continue;
    const distance = Math.hypot((sx - player.x) * innerWidth, (sy - player.y) * innerHeight);
    if (distance < Math.min(innerHeight * 8, innerWidth * 11)) collect(i);
  }
  if (celebrating) return;
  if (interact) {
    stop();
    showActions(true);
    sounds.play(friend.pal.id);
    if (friend.el.dataset.ride === 'walk') hop(friend.el.firstElementChild);
    say(`Play with ${friend.pal.name}`);
  } else if (target || keys.size || following || moving) frame = requestAnimationFrame(tick);
}

function collect(i) {
  room.found.add(i);
  saveProgress();
  $(`#star${i}`).remove();
  updateMeter();
  burst(player, 'star', 6);
  sounds.play('star', .9 + .12 * room.found.size);
  if (room.found.size === 3) {
    stop();
    celebrating = true;
    if (allFound()) drawPlayers();
    setTimeout(() => {
      if (!celebrating) return;
      celebrating = false;
      openWish();
    }, 560);
  }
}

function particle(id, x, y, dx, dy, size) {
  if (reduced.matches) return;
  const p = document.createElement('img');
  p.src = `art/${id}.webp`;
  p.alt = '';
  p.style.cssText = `left:${x}%;top:${y}%;width:${size / 10}vmin`;
  $('#effects').append(p);
  const motion = p.animate([
    { transform: 'scale(.32)' },
    { transform: `translate(${dx * .75}vw,${dy * .77}vh) scale(1.12) rotate(${dx * 4}deg)`, offset: .53 },
    { transform: `translate(${dx}vw,${dy}vh) scale(.5)`, opacity: 0 }
  ], { duration: 630 + Math.random() * 310, easing: 'ease-out' });
  motion.onfinish = () => p.remove();
}
function burst(actor, image, amount) {
  for (let i = 0; i < amount; i++) particle(image, actor.x, actor.y - 9, (Math.random() - .5) * 25, -5 - Math.random() * 19, 21 + Math.random() * 37);
}

function openWish() {
  stop();
  sounds.play('wish');
  $('#wishTitle').textContent = allFound() ? `You found all ${starTotal} stars!` : 'Make a wish!';
  $('.prize').src = allFound() ? 'art/crown.webp' : 'art/sunny.webp';
  dialog.showModal();
}
function decorate() {
  const wish = room.wish;
  magic.replaceChildren();
  playRoom.dataset.wish = wish || '';
  if (!wish) return;
  const count = wish === 'moon' ? 28 : wish === 'bubbles' ? 18 : 7;
  if (wish !== 'bubbles') magic.innerHTML = art(wish, 'sky');
  for (let i = 0; i < count; i++) {
    const prop = document.createElement('img');
    prop.src = `art/${{ bubbles: 'bubble', rainbow: 'cloud', moon: 'star' }[wish]}.webp`;
    prop.alt = '';
    const width = { bubbles: 12, rainbow: 22, moon: 4 }[wish] * (.4 + Math.random() * .78);
    prop.style.cssText = `width:${width}vmin;top:${10 + Math.random() * 47}%;left:${Math.random() * 97}%;animation-delay:${-Math.random() * 18}s`;
    magic.append(prop);
  }
}
for (const button of $('.wishes').children) button.onclick = () => {
  room.wish = button.dataset.wish;
  saveProgress();
  dialog.close();
  decorate();
  say(dreams[room.wish]);
  sounds.play(room.wish === 'bubbles' ? 'bubbles' : 'wish');
  burst(player, 'star', 14);
};
$('#again').onclick = () => {
  dialog.close();
  room.found.clear();
  room.wish = null;
  enter(room);
};
$('#meter').onclick = () => {
  if (hunt) return hint();
  if (room.found.size === 3) {
    celebrating = false;
    openWish();
  } else {
    const [x, y] = room.stars.find((_, i) => !room.found.has(i));
    go(x, y);
  }
};

function plant(x, y) {
  const flower = new Image();
  flower.alt = '';
  flower.src = `art/daisy${Math.floor(Math.random() * 3)}.webp`;
  flower.style.cssText = `left:${x}%;top:${y}%;width:${5 + Math.random() * 4}vmin`;
  const bed = $('#flowers');
  if (bed.childElementCount >= 32) bed.firstElementChild.remove();
  bed.append(flower);
}

function openMap() {
  if (celebrating) return;
  stop();
  const map = $('#map');
  const destinations = $('#destinations');
  destinations.replaceChildren();
  $('#mapTitle').textContent = hunt ? 'Find your friends' : 'Where to?';
  for (const scene of rooms) {
    const button = document.createElement('button');
    const hidden = hunt?.find(h => h.scene === scene);
    const badge = hidden ? `<span class="pin">${art(hidden.pal.id)}${hidden.found ? icon('check') : '?'}</span>` : '';
    const status = hidden ? `${hidden.pal.name} ${hidden.found ? 'found' : 'is hiding'}` : 'No one hiding';
    button.setAttribute('aria-label', `${scene.name}, ${hunt ? status : `${scene.found.size} of 3 stars`}`);
    if (scene === room) button.setAttribute('aria-current', 'location');
    button.innerHTML = `${art(scene.id, 'view')}${badge}${scene.name}${hunt ? '' : `<span class="score">${starsFor(scene)}</span>`}`;
    button.onclick = () => {
      map.close();
      if (scene === room) {
        if (hidden && !hidden.found) hint();
        return;
      }
      nextRoom(rooms.indexOf(scene) - rooms.indexOf(room));
    };
    destinations.append(button);
  }
  $('#mapSeek').innerHTML = `${art('seek')}${hunt ? 'Stop hide-and-seek' : 'Play hide-and-seek'}`;
  map.showModal();
  sounds.play('pop');
}
$('#mapButton').onclick = openMap;
$('#mapSeek').onclick = () => {
  $('#map').close();
  setHunt(!hunt);
};

const spots = [
  { id: 'gift', name: 'present', x: 19, y: 58 },
  { id: 'cushion', name: 'pillow', x: 50, y: 50 },
  { id: 'pot', name: 'flower pot', x: 81, y: 57 }
];
function setHunt(start) {
  if (celebrating) return;
  hunt = null;
  if (start) {
    const places = rooms.filter(scene => scene !== room);
    hunt = pals.filter(pal => pal !== chosen).map((pal, i) => ({
      pal, found: false,
      scene: i ? places.splice(Math.floor(Math.random() * places.length), 1)[0] : room,
      spot: spots[Math.floor(Math.random() * spots.length)]
    }));
  }
  enter(room);
  sounds.play(start ? 'rustle' : 'pop');
}

function hint() {
  const hiding = hunt.find(h => h.scene === room && !h.found);
  if (!hiding) return openMap();
  const { pal, spot } = hiding;
  go(spot.x, spot.y + 16);
  say(`Look behind the ${spot.name}!`);
  sounds.play(pal.id);
}

function showHidingSpots() {
  const hiding = hunt.find(h => h.scene === room && !h.found);
  if (!hiding) {
    say('Tap the house to see who’s hiding!');
    return;
  }
  say(`Where’s ${hiding.pal.name}?`);
  for (const spot of spots) {
    const button = document.createElement('button');
    const correct = spot === hiding.spot;
    button.className = 'spot';
    button.style.cssText = `left:${spot.x}%;top:${spot.y}%`;
    button.setAttribute('aria-label', `Look behind the ${spot.name}`);
    button.innerHTML = (correct ? art(hiding.pal.id, 'peek') : '') + art(spot.id, 'toy');
    button.onclick = () => {
      if (!correct) {
        sounds.play('rustle');
        hop(button.lastElementChild);
        button.disabled = true;
        burst(spot, 'cloud', 3);
        return;
      }
      stop();
      hiding.found = true;
      if (!reduced.matches) {
        // Start at the plush's current height, even halfway through a peek.
        const top = button.querySelector('.peek').getBoundingClientRect().top;
        button.style.setProperty('--peek-y', `${top - button.getBoundingClientRect().top}px`);
      }
      button.disabled = true;
      button.classList.add('found');
      button.setAttribute('aria-label', `Found ${hiding.pal.name}`);
      for (const other of $('#hidingSpots').children) other.disabled = true;
      sounds.play(hiding.pal.id);
      updateMeter();
      burst(spot, 'heart', 9);
      say(`You found ${hiding.pal.name}! Tap the house.`);
      if (hunt.every(h => h.found)) {
        const reunion = $('#reunion');
        $('#lineup').innerHTML = pals.map(pal => art(pal.id)).join('');
        reunion.returnValue = '';
        reunion.showModal();
        sounds.play('wish');
      }
    };
    $('#hidingSpots').append(button);
  }
}
$('#reunion').onclose = () => setHunt($('#reunion').returnValue === 'again');

$('#surprise').onclick = () => {
  const visitors = $('#visitors');
  visitors.replaceChildren();
  if (room.id === 'playroom') {
    sounds.play('car');
    const guests = pals.filter(pal => pal !== chosen && pal !== friend.pal);
    visitors.innerHTML = guests.map(pal => vehicle(rides[1], pal)).join('');
  } else if (room.id === 'lounge') {
    stop();
    showActions(false);
    ride = rides[0];
    drawPlayers();
    moveTo(player, 34, 49);
    sounds.play(chosen.id, 1.3);
    burst(player, 'heart', 10);
    if (!reduced.matches) player.el.firstElementChild.animate([
      { transform: 'scale(1.13,.77)' }, { transform: 'translateY(-76%) rotate(9deg)' },
      { transform: 'scale(1.13,.77)' }
    ], { duration: 620, iterations: 3, easing: 'ease-in-out' });
  } else if (room.id === 'bathroom') {
    sounds.play('bubbles');
    for (let i = 0; i < 10; i++) {
      const bubble = document.createElement('button');
      bubble.setAttribute('aria-label', 'Pop bubble');
      bubble.innerHTML = art('bubble');
      bubble.style.cssText = `left:${5 + i * 9}%;top:${27 + Math.random() * 49}%;animation-delay:${i * .12}s`;
      bubble.onclick = () => {
        sounds.play('pop', .8 + Math.random() * .55);
        bubble.remove();
      };
      visitors.append(bubble);
    }
  } else {
    const night = room.id === 'fort';
    const bug = night ? 'firefly' : 'butterfly';
    sounds.play(bug);
    say(night ? 'Light up all five fireflies!' : 'Tap the butterflies to plant flowers!');
    for (let i = 0; i < 5; i++) {
      const button = document.createElement('button');
      button.className = `bug ${bug}`;
      button.setAttribute('aria-label', `${night ? 'Light up firefly' : 'Catch butterfly'} ${i + 1}`);
      button.innerHTML = art(bug);
      button.style.cssText = `left:${12 + i * 19}%;top:${i % 2 ? 61 : 39}%;animation-delay:${-i * .73}s`;
      button.onclick = () => {
        sounds.play(bug, 1 + i * .1);
        if (!night) plant(button.offsetLeft * 100 / innerWidth, 59 + Math.random() * 18);
        button.disabled = true;
        if (!visitors.querySelector('button:enabled')) {
          say(night ? 'A sky full of fireflies!' : 'You made a butterfly garden!');
          burst(player, night ? 'star' : 'butterfly', 14);
          sounds.play('wish');
        }
      };
      visitors.append(button);
    }
  }
};
$('#visitors').onanimationend = event => {
  if (event.target.parentElement === $('#visitors')) event.target.remove();
};

function visitFriend() {
  if (hunt) return hint();
  rest(friend);
  const gap = Math.min(29, (ride === rides[0] ? 17 : 27) * innerHeight / innerWidth);
  go(friend.x + (friend.x < 50 ? gap : -gap), friend.y, true);
}
friend.el.onclick = visitFriend;
player.el.onclick = () => {
  if (!frame && ride.id === 'walk') hop(player.el.firstElementChild);
  sounds.play(chosen.id);
  burst(player, 'heart', 3);
};
$('#team').onclick = () => {
  together = !together;
  showActions(false);
  drawPlayers();
  sounds.play(friend.pal.id);
  say(together ? `${friend.pal.name} is coming too!` : `See you soon, ${friend.pal.name}!`);
  run();
};
function playTogether(dance) {
  stop();
  ride = rides[0];
  drawPlayers();
  const gap = Math.min(innerHeight / innerWidth * (dance ? 9 : 5.5), 14);
  const margin = bounds(player)[0] + gap;
  const center = clamp((friend.x + player.x) / 2, margin, 100 - margin);
  const y = friend.y;
  for (const actor of [player, friend]) {
    const direction = actor === player ? -1 : 1;
    moveTo(actor, center + gap * direction, y + direction * .5);
    burst(actor, dance ? 'star' : 'heart', 7);
    if (!reduced.matches) {
      if (dance) setSeated(actor, false);
      const action = actor.el.firstElementChild.animate(dance ? [
        { transform: 'rotate(-14deg)' }, { transform: 'translateY(-27%) rotate(9deg)' }, { transform: 'rotate(15deg)' },
        { transform: 'translateY(-10%) rotate(-12deg)' }, { transform: 'rotate(-14deg)' }
      ] : [{ rotate: '0deg' }, { rotate: `${-direction * 17}deg`, offset: .27 }, { rotate: `${-direction * 17}deg`, offset: .78 }, { rotate: '0deg' }],
      { duration: dance ? 560 : 1450, iterations: dance ? 4 : 1, easing: 'ease-in-out', delay: dance ? standDuration : 0 });
      if (dance) action.onfinish = () => {
        if (action.effect.target.isConnected) setSeated(actor, true);
      };
    }
  }
  sounds.play(dance ? chosen.id : 'hug');
  say(dance ? 'Wiggle, wiggle!' : `A hug from ${friend.pal.name}!`);
}
$('#hug').onclick = () => playTogether(false);
$('#dance').onclick = () => playTogether(true);
$('#actions .close').onclick = () => { showActions(false); $('#message').hidden = true; };

$('#start').onclick = () => {
  sounds.play(chosen.id);
  enter(room);
};
$('#change').onclick = () => {
  stop();
  hunt = null;
  celebrating = false;
  playRoom.hidden = true;
  $('#choose').hidden = false;
  $('#effects').replaceChildren();
  sounds.play('pop');
};
function nextRoom(offset) {
  if (celebrating) return;
  sounds.play('pop');
  enter(adjacent(offset));
  if (!reduced.matches) $('#scene').animate([{ opacity: .65 }, { opacity: 1 }], { duration: 160, easing: 'ease-out' });
}
$('#next').onclick = () => nextRoom(1);
$('#prev').onclick = () => nextRoom(-1);
$('#how').onclick = () => {
  stop();
  celebrating = false;
  $('#help').showModal();
  sounds.play('pop');
};
for (const button of document.querySelectorAll('dialog .close, .closeHelp')) button.onclick = () => button.closest('dialog').close();
$('#sound').onclick = () => {
  const enabled = sounds.toggle();
  $('#sound').setAttribute('aria-pressed', enabled);
  $('#sound use').setAttribute('href', enabled ? '#speaker' : '#muted');
  sounds.play('pop');
};

document.addEventListener('pointerdown', sounds.wake);
document.addEventListener('keydown', sounds.wake);
function steer({ clientX: x, clientY: y }) {
  go(x * 100 / innerWidth, y * 100 / innerHeight);
}
world.onpointerdown = event => {
  if (event.button !== 0 || event.target !== world) return;
  world.setPointerCapture(event.pointerId);
  steer(event);
  if (room.id === 'garden' && !hunt && target && target.y >= 50) {
    plant(target.x, target.y);
    sounds.play('pop', .8 + Math.random() * .5);
  }
  const effect = { bubbles: 'bubble', moon: 'star', rainbow: 'heart' }[room.wish];
  if (effect) {
    sounds.play('pop', .8 + Math.random() * .5);
    burst({ x: event.clientX * 100 / innerWidth, y: event.clientY * 100 / innerHeight + 9 }, effect, 4);
  }
};
world.onpointermove = event => { if (world.hasPointerCapture(event.pointerId)) steer(event); };
const directions = { ArrowRight: 'right', ArrowLeft: 'left', ArrowUp: 'up', ArrowDown: 'down', KeyD: 'right', KeyA: 'left', KeyW: 'up', KeyS: 'down' };
window.addEventListener('keydown', event => {
  if (event.altKey || event.metaKey || event.ctrlKey || $('dialog[open]')) return;
  const dir = directions[event.code];
  if (!$('#choose').hidden) {
    if (dir) {
      event.preventDefault();
      const shift = dir === 'left' || dir === 'up' ? -1 : 1;
      const button = $('#pals').children[(pals.indexOf(chosen) + shift + pals.length) % pals.length];
      button.click();
      $('#start').focus();
    } else if (event.key === 'Enter' && event.target === document.body) $('#start').click();
  } else if (dir && !celebrating) {
    event.preventDefault();
    if (keys.has(dir)) return;
    keys.add(dir);
    target = null;
    showActions(false);
    run();
  } else if (!event.repeat) {
    if (event.code === 'KeyE') visitFriend();
    if (event.code === 'KeyM') openMap();
    if (event.code === 'KeyH') setHunt(!hunt);
    if (event.key === 'Escape') showActions(false);
    if (event.key === '[') nextRoom(-1);
    if (event.key === ']') nextRoom(1);
    if (/^[1-4]$/.test(event.key)) {
      showActions(false);
      const button = $('#rides').children[Number(event.key) - 1];
      button.focus();
      button.click();
    }
  }
});
window.addEventListener('keyup', e => {
  const dir = directions[e.code];
  if (!keys.delete(dir) || keys.size || target || ride !== rides[0] || player.el.classList.contains('moving')) return;
  // A tap shorter than the rise still takes one step.
  const dx = (dir === 'right') - (dir === 'left'), dy = (dir === 'down') - (dir === 'up');
  go(player.x + dx * 5, player.y + dy * 5 * innerWidth / innerHeight);
});
window.addEventListener('blur', () => stop());
window.addEventListener('resize', () => {
  if (playRoom.hidden) return;
  stop();
  for (const actor of [player, friend]) moveTo(actor, actor.x, actor.y);
});
