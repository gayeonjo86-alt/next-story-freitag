'use strict';

const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (from, to, progress) => from + (to - from) * progress;
const phase = (start, end, progress) => clamp((progress - start) / (end - start));
const ease = (progress) => progress * progress * (3 - 2 * progress);
const interval = (start, end, progress) => ease(phase(start, end, progress));

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const documentProgress = $('.page-progress');
const hero = $('#top');

$$('a[href^="#"]').forEach((link) => {
  link.addEventListener('click', (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const target = $(link.hash);
    if (!target) return;

    event.preventDefault();
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ behavior: reducedMotion.matches ? 'instant' : 'smooth' });
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
  });
});

const imageDialog = $('.image-dialog');
const dialogImage = $('img', imageDialog);
const imacMockup = $('[data-imac]');
const imacScreenTemplate = $('#imac-screen');
const photoPrint = $('[data-photo-print]');
const storyMockup = $('[data-booth-story]');
const storyVideo = storyMockup && $('video', storyMockup);
let imacInView = false;
let photoInView = false;
let storyInView = false;
let inlineImacScreen;
let dialogImacScreen;
let dialogStoryVideo;
let zoomTrigger;

function mountImacScreen(container) {
  const screen = imacScreenTemplate.content.firstElementChild.cloneNode(true);
  container.append(screen);
  Promise.all($$('img', screen).map(image => image.decode())).then(() => {
    screen.setAttribute('data-ready', '');
  }).catch(() => {
    // The original mockup stays visible if either screen image fails to load.
    screen.remove();
  });
  return screen;
}

function syncImacPlayback() {
  const motionAllowed = !reducedMotion.matches;
  const playInline = motionAllowed && imacInView && !imageDialog.open;
  const playDialog = motionAllowed && imageDialog.open && zoomTrigger === imacMockup;
  if (playInline && !inlineImacScreen?.isConnected) inlineImacScreen = mountImacScreen(imacMockup);
  if (playDialog && !dialogImacScreen?.isConnected) dialogImacScreen = mountImacScreen(dialogImage.parentElement);
  inlineImacScreen?.toggleAttribute('data-playing', playInline);
  dialogImacScreen?.toggleAttribute('data-playing', playDialog);
}

function showPlayingStory(video) {
  video.addEventListener('playing', () => video.setAttribute('data-ready', ''), { once: true });
}

function setStoryPlayback(video, playing) {
  if (playing) {
    if (video.paused) video.play().catch(() => {});
  } else {
    video.pause();
  }
}

function syncStoryPlayback() {
  if (!storyVideo) return;
  const motionAllowed = !reducedMotion.matches;
  const playDialog = motionAllowed && imageDialog.open && zoomTrigger === storyMockup;
  setStoryPlayback(storyVideo, motionAllowed && storyInView && !imageDialog.open);
  if (playDialog && !dialogStoryVideo) {
    dialogStoryVideo = storyVideo.cloneNode(true);
    dialogStoryVideo.removeAttribute('data-ready');
    dialogStoryVideo.muted = true;
    showPlayingStory(dialogStoryVideo);
    dialogImage.parentElement.append(dialogStoryVideo);
  }
  if (dialogStoryVideo) setStoryPlayback(dialogStoryVideo, playDialog);
}

if (imacMockup) new IntersectionObserver(([entry]) => {
  imacInView = entry.isIntersecting;
  syncImacPlayback();
}, { threshold: .15 }).observe(imacMockup);
reducedMotion.addEventListener('change', syncImacPlayback);

photoPrint.setAttribute('data-flash-armed', '');
new IntersectionObserver(([entry]) => {
  photoInView = entry.isIntersecting;
  if (!photoInView) {
    photoPrint.removeAttribute('data-printing');
  } else if (entry.intersectionRatio >= .2) {
    $('img', photoPrint).decode().then(() => {
      photoPrint.toggleAttribute('data-printing', photoInView);
    }).catch(() => photoPrint.removeAttribute('data-flash-armed'));
  }
}, { threshold: .2 }).observe(photoPrint);

if (storyVideo) {
  showPlayingStory(storyVideo);
  new IntersectionObserver(([entry]) => {
    storyInView = entry.isIntersecting;
    syncStoryPlayback();
  }).observe(storyMockup);
}
reducedMotion.addEventListener('change', syncStoryPlayback);

$$('[data-zoom]').forEach((button) => {
  button.addEventListener('click', () => {
    const image = $('img', button);
    dialogImage.src = button.dataset.zoomSrc || image.currentSrc || image.src;
    dialogImage.alt = image.alt;
    zoomTrigger = button;
    imageDialog.showModal();
    syncImacPlayback();
    syncStoryPlayback();
  });
});
$('.image-close', imageDialog).addEventListener('click', () => imageDialog.close());
imageDialog.addEventListener('click', (event) => {
  if (event.target === imageDialog) imageDialog.close();
});
imageDialog.addEventListener('close', () => {
  dialogImacScreen?.remove();
  dialogImacScreen = null;
  dialogStoryVideo?.pause();
  dialogStoryVideo?.remove();
  dialogStoryVideo = null;
  syncImacPlayback();
  syncStoryPlayback();
  zoomTrigger?.focus({ preventScroll: true });
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && imageDialog.open) event.stopPropagation();
}, true);

const motionLayers = $$('[data-motion]');
const nearbyLayers = new Set();
const layerObserver = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    const layer = entry.target;
    // Swoop layers start off-screen sideways, so keep them tracked.
    if (entry.isIntersecting || layer.dataset.motion === 'swoop') {
      nearbyLayers.add(layer);
    } else {
      nearbyLayers.delete(layer);
    }
  }
  requestRender();
}, { rootMargin: '170px 0px' });

motionLayers.forEach((layer) => layerObserver.observe(layer));

function updateLayers(viewHeight) {
  const strength = innerWidth < 761 ? .55 : 1;
  // Measure every visible layer before writing styles, including the offset
  // parent for each Figma composition.
  const frames = [...nearbyLayers].map((layer) => {
    const top = (layer.offsetParent?.getBoundingClientRect().top ?? 0) + layer.offsetTop;
    return { layer, top, height: layer.offsetHeight };
  });
  for (const { layer, top, height } of frames) {
    const mode = layer.dataset.motion;
    const wide = mode === 'wide';
    // Brand Values text arrives early so all of it shows before the section ends.
    const quick = mode === 'text' && layer.closest('#values');
    const appeared = quick ? interval(1.08, .9, top / viewHeight) : interval(wide ? .72 : .82, wide ? .32 : .57, top / viewHeight);
    const entering = 1 - appeared;
    const side = Number.parseInt(layer.style.getPropertyValue('--x'), 10) > 860 ? 1 : -1;
    const drift = clamp((top + Math.min(height, viewHeight) * .5 - viewHeight * .5) / viewHeight, -1, 1);

    let x = 0;
    let y = 0;
    let scale = 1;
    let opacity = 1;
    let mask = 'none';

    if (mode === 'swatch') {
      layer.style.setProperty('--swatch-right', `${entering * 100}%`);
    } else if (wide) {
      y = drift * 16;
      scale = 1 + .075 * entering;
    } else if (mode === 'drift') {
      y = 32 * entering + 22 * drift * side;
      opacity = mix(.38, 1, appeared);
    } else if (mode === 'swoop') {
      const e = interval(1.05, .2, top / viewHeight);
      const rest = 1 - e;
      x = side * innerWidth * .6 * rest ** 1.15 / strength;
      y = 0;
      opacity = mix(.0, 1, Math.min(1, e * 2.2));
    } else if (mode === 'slide') {
      x = side * 62 * entering;
      y = 20 * entering;
      opacity = mix(.15, 1, appeared);
    } else {
      x = mode === 'type' ? side * 48 * entering : 0;
      y = (mode === 'text' ? 18 : 36) * entering;
      opacity = appeared;
      if (mode === 'reveal') mask = `inset(0 0 ${14 * entering}% 0)`;
    }

    layer.style.setProperty('--motion-x', `${x * strength}px`);
    layer.style.setProperty('--motion-y', `${y * strength}px`);
    layer.style.setProperty('--motion-scale', scale);
    layer.style.setProperty('--motion-opacity', opacity);
    layer.style.setProperty('--motion-mask', mask);
  }
}

const transformation = $('#transform');
const pin = $('.transform-pin');
const canvas = $('.transform-art');
const canvasContext = canvas.getContext('2d');
const range = $('#transform-position');
const steps = $$('.transform-steps button');
const truck = new Image();
const bag = new Image();
let artReady = false;
let manualProgress = 0;
let lastProgress = -1;
let artWidth = 0;
let artHeight = 0;
let artRatio = 1;

const ART_W = 1000;
const ART_H = 470;
const TRUCK = { x: 22, y: -76, w: 955, h: 955 / 1.5 };
const TARP = { x: 36, y: 333, w: 1206, h: 301 };
const BAG = { x: 315, y: 37, w: 370, h: 376 };

function loadArt(image, source) {
  image.src = source;
  return image.decode();
}

if (canvasContext) {
  new IntersectionObserver((entries, observer) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    observer.disconnect();
    Promise.all([
      loadArt(truck, 'assets/transform-truck.webp'),
      loadArt(bag, 'assets/transform-bag.webp'),
    ]).then(() => {
      artReady = true;
      requestRender();
    }).catch(() => document.body.classList.add('no-canvas'));
  }, { rootMargin: '125% 0px' }).observe(transformation);

  new ResizeObserver(() => {
    const { width, height } = canvas.getBoundingClientRect();
    artWidth = width;
    artHeight = height;
    artRatio = Math.min(devicePixelRatio, 2);
    canvas.width = Math.max(1, Math.round(width * artRatio));
    canvas.height = Math.max(1, Math.round(height * artRatio));
    lastProgress = -1;
    requestRender();
  }).observe(canvas);
} else {
  document.body.classList.add('no-canvas');
}

function desiredScroll(progress, behavior) {
  const end = transformation.offsetHeight - pin.offsetHeight;
  if (reducedMotion.matches) {
    manualProgress = progress;
    requestRender();
  } else {
    const top = window.scrollY + transformation.getBoundingClientRect().top;
    window.scrollTo({ top: top + progress * end, behavior });
  }
}

range.addEventListener('input', () => desiredScroll(Number(range.value) / 1000, 'instant'));
steps.forEach((step) => {
  step.addEventListener('click', () => desiredScroll(Number(step.dataset.position), 'smooth'));
});

function line(ctx, coordinates) {
  ctx.beginPath();
  ctx.moveTo(...coordinates[0]);
  for (const coordinate of coordinates.slice(1)) ctx.lineTo(...coordinate);
  ctx.stroke();
}

const logoMotion = $('.logo-motion');
const logoContext = logoMotion.getContext('2d');
const LOGO_ANIMATION_MS = 4500;
const LOGO_LOOP_MS = 5000;
let logoVisible = false;
let logoFrame = null;
let logoStartedAt = null;
let lastLogoProgress = -1;

// Coordinates follow the construction drawing already in the Logo Type layout.
const logoParts = [
  { edge: [[124,205],[154,166],[216,166],[224,354],[225,581],[196,620],[124,620]],
    holes: [[[164,435],[187,435],[187,517],[164,517]]], offset: [-83,47] },
  { edge: [[216,166],[466,452],[541,620],[437,620],[224,354]],
    holes: [[[276,275],[321,329],[305,343],[260,290]], [[356,369],[404,427],[388,442],[339,384]]], offset: [31,74] },
  { edge: [[466,452],[466,211],[429,211],[526,65],[623,211],[574,211],[574,581],[541,620]],
    holes: [], offset: [74,-62] },
];
const logoOutline = [[124,620],[124,205],[154,166],[216,166],[466,452],[466,211],
  [429,211],[526,65],[623,211],[574,211],[574,581],[541,620],[437,620],
  [224,354],[225,581],[196,620]];
const logoHoles = logoParts.flatMap((part) => part.holes);
const constructionLines = [
  [[0,620],[720,620]], [[0,166],[720,166]], [[0,211],[720,211]],
  [[131,0],[131,720]], [[214,0],[214,720]], [[429,720],[429,0]],
  [[623,720],[623,0]], [[526,0],[526,65]],
  [[0,0],[154,166]], [[68,0],[216,166]], [[0,69],[124,205]],
  [[579,0],[526,65]], [[716,0],[587,157]],
  [[26,720],[124,620]], [[109,720],[196,620]], [[524,720],[437,620]],
  [[629,720],[541,620]], [[704,720],[574,581]],
  [[0,305],[124,305]], [[0,435],[124,435]], [[0,517],[124,517]],
];

function logoPath(contours) {
  const path = new Path2D();
  for (const contour of contours) {
    path.moveTo(...contour[0]);
    for (const point of contour.slice(1)) path.lineTo(...point);
    path.closePath();
  }
  return path;
}

const assembledLogo = logoPath([logoOutline, ...logoHoles]);
const logoPiecePaths = logoParts.map(({ edge, holes }) => logoPath([edge, ...holes]));
const tracedEdges = [logoOutline, ...logoHoles].map((points) => ({
  path: logoPath([points]),
  length: points.reduce((sum, [x, y], index) => {
    const [previousX, previousY] = points.at(index - 1);
    return sum + Math.hypot(x - previousX, y - previousY);
  }, 0),
}));

function drawLogo(progress) {
  const ctx = logoContext;
  const scale = logoMotion.width / 720;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, 720, 720);

  const solid = interval(.63, .75, progress);
  const guides = 1 - .88 * interval(.53, .77, progress);
  ctx.lineWidth = 1.05;
  ctx.strokeStyle = `rgba(20, 34, 45, ${.43 * guides})`;
  constructionLines.forEach(([start, end], index) => {
    const delay = (index % 7) * .024;
    const extension = interval(.015 + delay, .24 + delay, progress);
    if (extension === 0) return;
    line(ctx, [start, [mix(start[0], end[0], extension), mix(start[1], end[1], extension)]]);
  });

  const join = interval(.40, .71, progress);
  const piecesOpacity = interval(.38, .53, progress) * (1 - solid);
  if (piecesOpacity > 0) {
    const pieceColors = ['#171a1d', '#0097fd', '#171a1d'];
    logoParts.forEach(({ offset }, index) => {
      ctx.save();
      ctx.translate(offset[0] * (1 - join), offset[1] * (1 - join));
      ctx.globalAlpha = piecesOpacity;
      ctx.fillStyle = pieceColors[index];
      ctx.fill(logoPiecePaths[index], 'evenodd');
      ctx.restore();
    });
  }

  if (solid > 0) {
    ctx.save();
    ctx.globalAlpha = solid;
    ctx.fillStyle = '#0097fd';
    ctx.fill(assembledLogo, 'evenodd');
    ctx.clip(assembledLogo, 'evenodd');
    const sweep = mix(-290, 1200, interval(.64, .89, progress));
    ctx.lineWidth = 78;
    ctx.strokeStyle = 'rgba(211, 242, 255, .32)';
    line(ctx, [[sweep - 710, 710], [sweep, 0]]);
    ctx.restore();
  }

  const ink = 1 - interval(.55, .79, progress);
  ctx.lineWidth = 2.1;
  ctx.strokeStyle = `rgba(14, 22, 28, ${ink})`;
  for (const [index, edge] of tracedEdges.entries()) {
    const amount = interval(.135 + index * .04, .51 + index * .025, progress);
    ctx.setLineDash([edge.length, edge.length]);
    ctx.lineDashOffset = edge.length * (1 - amount);
    ctx.stroke(edge.path);
  }
  ctx.setLineDash([]);

  for (const [index, [x, y]] of [...logoOutline, ...logoHoles.flat()].entries()) {
    const delay = (index % 9) * .025;
    const point = interval(.13 + delay, .23 + delay, progress);
    if (point === 0) continue;
    ctx.fillStyle = `rgba(14, 22, 28, ${ink * point})`;
    ctx.beginPath();
    ctx.arc(x, y, 3.6 * point, 0, 2 * Math.PI);
    ctx.fill();
  }
}

function playLogoFrame(time) {
  logoStartedAt ??= time;
  const elapsed = (time - logoStartedAt) % LOGO_LOOP_MS;
  const progress = clamp(elapsed / LOGO_ANIMATION_MS);

  if (progress !== lastLogoProgress) {
    lastLogoProgress = progress;
    const opacity = interval(0, .12, progress) * (1 - interval(.86, 1, progress));
    logoMotion.style.opacity = opacity;
    if (opacity > 0) drawLogo(progress);
  }

  logoFrame = requestAnimationFrame(playLogoFrame);
}

function syncLogoPlayback() {
  if (logoVisible && !document.hidden && !reducedMotion.matches) {
    if (logoFrame === null) logoFrame = requestAnimationFrame(playLogoFrame);
  } else if (logoFrame !== null) {
    cancelAnimationFrame(logoFrame);
    logoFrame = null;
    logoStartedAt = null;
    lastLogoProgress = -1;
    logoMotion.style.opacity = 0;
  }
}

if (logoContext) {
  new ResizeObserver(([{ contentRect }]) => {
    if (contentRect.width === 0) return;
    const pixelWidth = Math.max(1, Math.round(contentRect.width * Math.min(devicePixelRatio, 2)));
    if (logoMotion.width === pixelWidth && logoMotion.height === pixelWidth) return;
    logoMotion.width = pixelWidth;
    logoMotion.height = pixelWidth;
    lastLogoProgress = -1;
  }).observe(logoMotion);

  new IntersectionObserver(([{ isIntersecting }]) => {
    logoVisible = isIntersecting;
    syncLogoPlayback();
  }).observe(logoMotion.parentElement);
  document.addEventListener('visibilitychange', syncLogoPlayback);
  reducedMotion.addEventListener('change', syncLogoPlayback);
}

function drawGround(ctx, progress) {
  const truckPhase = 1 - interval(.12, .38, progress);
  const foldPhase = interval(.18, .32, progress) * (1 - interval(.76, .94, progress));
  const bagPhase = interval(.8, .96, progress);
  const halo = ctx.createRadialGradient(500, 238, 20, 500, 238, 375);
  halo.addColorStop(0, `rgba(0, 128, 226, ${.15 + .09 * foldPhase})`);
  halo.addColorStop(.58, 'rgba(0, 82, 148, .065)');
  halo.addColorStop(1, 'rgba(0, 82, 148, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, ART_W, ART_H);

  ctx.lineWidth = 1;
  ctx.strokeStyle = `rgba(219, 233, 255, ${truckPhase * .38})`;
  line(ctx, [[0, 405], [1000, 405]]);
  ctx.setLineDash([21, 29]);
  ctx.lineDashOffset = progress * 510;
  ctx.strokeStyle = `rgba(0, 151, 253, ${truckPhase * .75})`;
  line(ctx, [[0, 425], [1000, 425]]);
  ctx.setLineDash([]);

  ctx.strokeStyle = `rgba(151, 214, 255, ${foldPhase * .27})`;
  for (const [x, y, dx, dy] of [[143, 71, 1, 1], [857, 71, -1, 1], [143, 390, 1, -1], [857, 390, -1, -1]]) {
    line(ctx, [[x, y + dy * 21], [x, y], [x + dx * 21, y]]);
  }

  if (bagPhase) {
    ctx.fillStyle = `rgba(76, 172, 239, ${bagPhase * .13})`;
    ctx.beginPath();
    ctx.ellipse(500, 414, 132, 6, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawTruck(ctx, progress) {
  const scale = TRUCK.w / truck.naturalWidth;
  const depart = interval(.16, .38, progress);
  const roll = mix(-27, 24, interval(0, .145, progress)) + 410 * depart;
  const x = TRUCK.x + roll;
  const home = {
    x: x + TARP.x * scale,
    y: TRUCK.y + TARP.y * scale,
    w: TARP.w * scale,
    h: TARP.h * scale,
  };

  if (depart < 1) {
    ctx.save();
    if (progress >= .156) {
      ctx.beginPath();
      ctx.rect(0, -100, ART_W + 500, ART_H + 200);
      ctx.rect(home.x, home.y, home.w, home.h);
      ctx.clip('evenodd');
    }
    ctx.globalAlpha = 1 - depart;
    ctx.drawImage(truck, x, TRUCK.y, TRUCK.w, TRUCK.h);
    ctx.restore();
  }

  return home;
}

function texture(ctx, sx, sy, sw, sh, x, y, width, height, alpha = 1) {
  if (width <= 0 || height <= 0 || alpha <= 0) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.drawImage(truck, sx, sy, sw, sh, x, y, width, height);
  ctx.restore();
}

function panel(ctx, source, quad) {
  const [topLeft, topRight, bottomRight, bottomLeft] = quad;
  const { x, y, w, h } = source;
  const topWidth = topRight[0] - topLeft[0];
  const bottomWidth = bottomRight[0] - bottomLeft[0];
  const height = bottomLeft[1] - topLeft[1];
  if (Math.abs(height) < 1) return;

  // Narrow vertical strips interpolate their top and bottom widths so a fold
  // can tilt toward the camera while keeping the same tarp texture.
  const strips = 48;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(...topLeft);
  for (const point of quad.slice(1)) ctx.lineTo(...point);
  ctx.closePath();
  ctx.clip();
  for (let i = 0; i < strips; i += 1) {
    const proportion = i / strips;
    const tx = topLeft[0] + topWidth * proportion;
    const bx = bottomLeft[0] + bottomWidth * proportion;
    const stripWidth = mix(topWidth, bottomWidth, .5) / strips + .55;
    ctx.save();
    ctx.transform(1, 0, (bx - tx) / Math.abs(height), Math.sign(height), tx, topLeft[1]);
    ctx.drawImage(truck, x + w * proportion, y, w / strips, h, 0, 0, stripWidth, Math.abs(height));
    ctx.restore();
  }
  ctx.restore();
}

function drawTarp(ctx, progress, home) {
  if (progress < .156 || progress >= .875) return;

  const lift = interval(.156, .36, progress);
  const cut = interval(.38, .53, progress);
  const fold = interval(.50, .78, progress);
  const topFold = interval(.58, .78, progress);
  const bottomFold = interval(.51, .68, progress);
  const reveal = interval(.72, .875, progress);
  const fixedHome = TRUCK.x + 24 + TARP.x * (TRUCK.w / truck.naturalWidth);
  const centerX = mix(fixedHome + home.w / 2, 500, lift);
  const centerY = mix(home.y + home.h / 2, 233, lift) + 41 * fold;
  const fullWidth = mix(home.w, 654, lift);
  const afterCut = mix(fullWidth, 380, cut);
  const width = mix(afterCut, 308, fold);
  const height = mix(mix(home.h, 204, lift), 197, fold);
  const left = centerX - width / 2;
  const top = centerY - height / 2;
  const crop = TARP.w * .23 * cut;
  const source = { x: TARP.x + crop, y: TARP.y, w: TARP.w - 2 * crop, h: TARP.h };

  ctx.save();
  ctx.globalAlpha = 1 - reveal;

  if (cut > 0 && cut < 1) {
    const trimWidth = (fullWidth - afterCut) / 2;
    const retreat = 31 * cut;
    texture(ctx, TARP.x, TARP.y, crop, TARP.h,
      centerX - afterCut / 2 - trimWidth - retreat, top + 17 * cut, trimWidth, height, 1 - cut);
    texture(ctx, TARP.x + TARP.w - crop, TARP.y, crop, TARP.h,
      centerX + afterCut / 2 + retreat, top + 17 * cut, trimWidth, height, 1 - cut);
  }

  if (fold === 0) {
    texture(ctx, source.x, source.y, source.w, source.h, left, top, width, height);
  } else {
    const upper = .34;
    const lower = .22;
    const hingeTop = top + upper * height;
    const hingeBottom = top + (1 - lower) * height;
    const upperOutside = hingeTop - Math.cos(topFold * Math.PI * .85) * upper * height;
    const lowerOutside = hingeBottom + Math.cos(bottomFold * Math.PI * .93) * lower * height;
    const upperInset = Math.sin(topFold * Math.PI) * 26;
    const lowerInset = Math.sin(bottomFold * Math.PI) * 16;
    const topSource = { ...source, h: source.h * upper };
    const bottomSource = { ...source, y: source.y + source.h * (1 - lower), h: source.h * lower };

    texture(ctx, source.x, source.y + topSource.h, source.w, source.h - topSource.h - bottomSource.h,
      left, hingeTop, width, hingeBottom - hingeTop);
    panel(ctx, bottomSource, [[left, hingeBottom], [left + width, hingeBottom],
      [left + width - lowerInset, lowerOutside], [left + lowerInset, lowerOutside]]);
    panel(ctx, topSource, [[left + upperInset, upperOutside], [left + width - upperInset, upperOutside],
      [left + width, hingeTop], [left, hingeTop]]);
    ctx.strokeStyle = `rgba(8, 15, 24, ${.7 * fold})`;
    ctx.lineWidth = 2 + fold * 2;
    line(ctx, [[left + upperInset, upperOutside], [left + width - upperInset, upperOutside]]);
    line(ctx, [[left, hingeBottom], [left + width, hingeBottom]]);
  }

  const guides = interval(.29, .38, progress) * (1 - interval(.49, .59, progress));
  if (guides) {
    ctx.strokeStyle = `rgba(255, 255, 255, ${guides * .92})`;
    ctx.lineWidth = 1.8;
    ctx.setLineDash([5, 7]);
    for (const offset of [.21, .79]) {
      line(ctx, [[left + width * offset, top - 14], [left + width * offset, top + height + 14]]);
    }
    ctx.setLineDash([]);
  }

  ctx.restore();
}

function drawTransformation(progress) {
  const ctx = canvasContext;
  if (!artReady || !artWidth || !artHeight) return;
  const mobileZoom = artWidth < 620 ? 1 + .82 * interval(.26, .76, progress) : 1;
  const scale = Math.min(artWidth * mobileZoom / ART_W, artHeight / ART_H);
  const offsetX = (artWidth - ART_W * scale) / 2;
  const offsetY = (artHeight - ART_H * scale) / 2;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale * artRatio, 0, 0, scale * artRatio, offsetX * artRatio, offsetY * artRatio);
  drawGround(ctx, progress);
  const home = drawTruck(ctx, progress);
  drawTarp(ctx, progress, home);

  const reveal = interval(.72, .875, progress);
  if (reveal > 0) {
    const size = mix(.89, 1, reveal);
    const w = BAG.w * size;
    const h = BAG.h * size;
    ctx.globalAlpha = reveal;
    ctx.drawImage(bag, BAG.x + (BAG.w - w) / 2, BAG.y + BAG.h - h, w, h);
    ctx.globalAlpha = 1;
  }
}

function updateTransformation(viewHeight) {
  if (!canvasContext) return;
  const bounds = transformation.getBoundingClientRect();
  if (bounds.bottom < -1 || bounds.top > viewHeight + 1) return;
  const progress = reducedMotion.matches
    ? manualProgress
    : clamp(-bounds.top / Math.max(1, bounds.height - pin.offsetHeight));

  if (progress === lastProgress) return;
  range.value = Math.round(progress * 1000);
  range.style.setProperty('--position', `${progress * 100}%`);
  const selected = progress < .29 ? 0 : progress < .74 ? 1 : 2;
  range.setAttribute('aria-valuetext', steps[selected].textContent);
  for (const [index, step] of steps.entries()) {
    if (index === selected) {
      step.setAttribute('aria-current', 'step');
    } else {
      step.removeAttribute('aria-current');
    }
  }
  drawTransformation(progress);
  if (artReady) lastProgress = progress;
}

let pendingFrame = false;
function requestRender() {
  if (pendingFrame) return;
  pendingFrame = true;
  requestAnimationFrame(() => {
    pendingFrame = false;
    const height = innerHeight;
    const maxScroll = document.documentElement.scrollHeight - height;
    documentProgress.style.setProperty('--page-progress', clamp(scrollY / Math.max(1, maxScroll)));
    if (!reducedMotion.matches) {
      updateLayers(height);
      if (scrollY < hero.offsetHeight + height) {
        hero.style.setProperty('--hero-scale', 1 + .17 * interval(0, hero.offsetHeight, scrollY));
      }
    }

    updateTransformation(height);
  });
}

window.addEventListener('scroll', requestRender, { passive: true });
window.addEventListener('resize', requestRender);
reducedMotion.addEventListener('change', () => {
  lastProgress = -1;
  requestRender();
});
requestRender();
