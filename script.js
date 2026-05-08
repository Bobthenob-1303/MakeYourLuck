const DECK_API   = 'https://deckofcardsapi.com/api/deck';
const ADVICE_API = 'https://api.adviceslip.com/advice';
const STORAGE_KEY = 'luck-generator-cards';


let deckId      = null;
let isFlipped   = false;
let isAnimating = false;

let history = loadHistory();


const cardContainer = document.getElementById('card-container');
const cardFlipper   = document.getElementById('card-flipper');
const cardImg       = document.getElementById('card-img');
const advicePanel   = document.getElementById('advice-panel');
const adviceLoading = document.getElementById('advice-loading');
const adviceText    = document.getElementById('advice-text');
const controls      = document.getElementById('controls');
const btnDrawAgain  = document.getElementById('btn-draw-again');
const btnRemove     = document.getElementById('btn-remove');
const btnClear      = document.getElementById('btn-clear');
const stackEl       = document.getElementById('stack');
const stackCount    = document.getElementById('stack-count');


function loadHistory() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch { return []; }
}

function saveHistory() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(history));
}


async function getDeck() {
  if (deckId) return deckId;
  const res  = await fetch(`${DECK_API}/new/shuffle/?deck_count=1`);
  const data = await res.json();
  deckId = data.deck_id;
  return deckId;
}

async function drawCard() {
  const id   = await getDeck();
  const res  = await fetch(`${DECK_API}/${id}/draw/?count=1`);
  const data = await res.json();
  if (!data.success || !data.cards.length) {
    deckId = null;
    return drawCard();
  }
  return data.cards[0];
}

async function fetchAdvice() {
  const res  = await fetch(`${ADVICE_API}?t=${Date.now()}`);
  const data = await res.json();
  return data.slip.advice;
}


async function flip() {
  if (isAnimating || isFlipped) return;
  isAnimating = true;
  cardContainer.style.pointerEvents = 'none';


  advicePanel.classList.add('visible');
  adviceLoading.classList.remove('hidden');
  adviceText.classList.remove('visible');
  adviceText.textContent = '';


  const [card, advice] = await Promise.all([drawCard(), fetchAdvice()]);


  await new Promise(resolve => {
    const img = new Image();
    img.onload = img.onerror = resolve;
    img.src = card.images.png;
  });


  cardImg.src = card.images.png;


  cardFlipper.classList.add('flipped');
  isFlipped = true;


  await delay(380);
  adviceLoading.classList.add('hidden');
  adviceText.textContent = advice;
  adviceText.classList.add('visible');


  await delay(250);
  controls.classList.add('visible');

  isAnimating = false;


  const entry = { src: card.images.png, advice };
  history.push(entry);
  saveHistory();
  pushToStack(entry);
  updateCount();
}


async function resetCard() {
  if (isAnimating) return;
  isAnimating = true;

  advicePanel.classList.remove('visible');
  cardFlipper.classList.remove('flipped');
  isFlipped = false;

  await delay(380);
  cardImg.src = '';
  adviceText.classList.remove('visible');
  adviceLoading.classList.remove('hidden');
  cardContainer.style.pointerEvents = 'auto';

  isAnimating = false;
}


function pushToStack(entry) {
  const div = document.createElement('div');
  div.className = 'stack-entry';

  div.innerHTML = `
    <div class="stack-card">
      <img src="${entry.src}" alt="Card" />
    </div>
    <p class="stack-advice">${entry.advice}</p>
  `;

  stackEl.appendChild(div);

  stackEl.scrollTo({ left: stackEl.scrollWidth, behavior: 'smooth' });
}

function rebuildStack() {
  stackEl.innerHTML = '';
  history.forEach(entry => pushToStack(entry));
  updateCount();
}

function updateCount() {
  const n = history.length;
  stackCount.textContent = n === 0 ? '' : n === 1 ? '1 card drawn' : `${n} cards drawn`;

  btnRemove.style.display = n < 1 ? 'none' : '';
  btnClear.style.display  = n < 1 ? 'none' : '';
  if (n > 0) controls.classList.add('visible');
}


function removePrevious() {
  if (history.length === 0) return;
  history.pop();
  saveHistory();
  // Remove last child from stack
  const last = stackEl.lastElementChild;
  if (last) {
    last.style.transition = 'opacity 0.25s, transform 0.25s';
    last.style.opacity = '0';
    last.style.transform = 'translateY(-10px) scale(0.96)';
    setTimeout(() => last.remove(), 260);
  }
  updateCount();
}


function clearAll() {
  history = [];
  saveHistory();

  const entries = [...stackEl.querySelectorAll('.stack-entry')];
  entries.reverse().forEach((el, i) => {
    setTimeout(() => {
      el.style.transition = 'opacity 0.2s, transform 0.2s';
      el.style.opacity = '0';
      el.style.transform = 'scale(0.95)';
      setTimeout(() => el.remove(), 210);
    }, i * 40);
  });
  updateCount();
}


const delay = ms => new Promise(r => setTimeout(r, ms));

/* ── Events ──────────────────────────────────── */
cardContainer.addEventListener('click', flip);
cardContainer.addEventListener('keydown', e => {
  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); }
});
btnDrawAgain.addEventListener('click', resetCard);
btnRemove.addEventListener('click', removePrevious);
btnClear.addEventListener('click', clearAll);


getDeck().catch(() => {});
rebuildStack(); // restore persisted history on load