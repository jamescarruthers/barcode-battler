/* Question generators for Zap It!
 *
 * Every generator returns a question:
 *   { text, say, visual, size, choices:[{label, code, emoji}], answer, reveal, revealSay, needsVoice }
 * `code` is what the QR code on a target holds. Codes use only A-Z and 0-9 so
 * that a scanner set to the wrong keyboard layout cannot mangle them.
 */
(function (root) {
  'use strict';

  // ---------- helpers ----------
  const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const shuffle = (arr) => {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  };
  const sample = (arr, n) => shuffle(arr).slice(0, n);
  const PREFIX = 'BB';
  const codeFor = (s) => PREFIX + String(s).toUpperCase().replace(/[^A-Z0-9]/g, '');

  const toChoice = (c) => {
    if (c && typeof c === 'object') {
      return { label: String(c.label), code: codeFor(c.code != null ? c.code : c.label), emoji: !!c.emoji, word: c.word };
    }
    return { label: String(c), code: codeFor(c), emoji: false };
  };

  /* Build a question from one right answer and a pool of wrong ones. */
  function make(q, right, wrongPool, n) {
    const r = toChoice(right);
    const seen = new Set([r.code]);
    const wrong = [];
    for (const w of wrongPool) {
      const c = toChoice(w);
      if (seen.has(c.code)) continue;
      seen.add(c.code);
      wrong.push(c);
      if (wrong.length === n - 1) break;
    }
    const choices = shuffle([r, ...wrong]);
    return Object.assign({ size: 'lg' }, q, { choices, answer: choices.indexOf(r) });
  }

  /* Wrong answers for a number: close neighbours first, so a guess is not enough. */
  function nearNumbers(ans, opts) {
    const o = Object.assign({ min: 0, max: 1000 }, opts);
    const near = shuffle([ans - 1, ans + 1, ans - 2, ans + 2]);
    const far = shuffle([ans + 10, ans - 10, ans + 3, ans - 3, ans + 5, ans - 5]);
    const s = String(ans);
    if (s.length === 2 && s[0] !== s[1] && s[1] !== '0') far.unshift(Number(s[1] + s[0]));
    const fill = [];
    for (let i = 1; i < 12; i++) fill.push(ans + 3 + i, ans - 3 - i);
    return [...near.slice(0, 2), ...shuffle([...near.slice(2), ...far]), ...fill]
      .filter((x) => x >= o.min && x <= o.max && x !== ans);
  }

  // ---------- data ----------
  const COUNTERS = ['🍎', '⭐', '🐸', '🐟', '🎈', '🍓', '🐝', '🚗', '🌸', '🦆', '🍪', '⚽'];

  const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
    'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
  const TENS_WORDS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
  const numberWord = (n) => {
    if (n <= 20) return NUMBER_WORDS[n];
    if (n === 100) return 'one hundred';
    const t = Math.floor(n / 10), u = n % 10;
    return TENS_WORDS[t] + (u ? '-' + NUMBER_WORDS[u] : '');
  };

  // Picture words. Every emoji here is an old, widely supported one.
  const PICS = {
    cat: '🐱', dog: '🐶', sun: '☀️', hat: '🎩', pig: '🐷', bus: '🚌', bed: '🛏️', cup: '☕', fox: '🦊',
    hen: '🐔', bat: '🦇', bug: '🐛', pen: '🖊️', van: '🚐', map: '🗺️', web: '🕸️', nut: '🥜', ant: '🐜',
    egg: '🥚', bee: '🐝', cow: '🐄', key: '🔑', box: '📦', leg: '🦵', bin: '🗑️', car: '🚗', ram: '🐏',
    rat: '🐀', owl: '🦉',
    fish: '🐟', frog: '🐸', duck: '🦆', ship: '🚢', star: '⭐', moon: '🌙', tree: '🌳', book: '📖',
    cake: '🎂', ball: '⚽', bird: '🐦', bear: '🐻', lion: '🦁', boat: '⛵', goat: '🐐', sock: '🧦',
    shoe: '👟', drum: '🥁', bell: '🔔', ring: '💍', milk: '🥛', crab: '🦀', rain: '🌧️', nose: '👃',
    sheep: '🐑', horse: '🐴', house: '🏠', mouse: '🐭', snake: '🐍', train: '🚂', plane: '✈️',
    apple: '🍎', pizza: '🍕', clock: '⏰', spoon: '🥄', bread: '🍞', snail: '🐌', whale: '🐳',
    shark: '🦈', tiger: '🐯', zebra: '🦓', robot: '🤖', lemon: '🍋', queen: '👸', chick: '🐥',
    cheese: '🧀', grapes: '🍇', carrot: '🥕', flower: '🌸', rocket: '🚀', dragon: '🐉', spider: '🕷️',
    monkey: '🐵', rabbit: '🐰', turtle: '🐢', banana: '🍌', guitar: '🎸', violin: '🎻', orange: '🍊',
    watch: '⌚', rainbow: '🌈', penguin: '🐧', giraffe: '🦒', octopus: '🐙', elephant: '🐘',
    dinosaur: '🦖', butterfly: '🦋', umbrella: '☂️', kangaroo: '🦘', cloud: '☁️', light: '💡',
    night: '🌃', crown: '👑', snow: '❄️', fire: '🔥', hand: '✋', corn: '🌽', fork: '🍴', coat: '🧥',
    shell: '🐚', tooth: '🦷', three: '3️⃣', toy: '🧸', boy: '👦', girl: '👧',
  };
  const pic = (w) => PICS[w];
  const picChoice = (w) => ({ label: PICS[w], code: w, emoji: true, word: w });

  const CVC = ['cat', 'dog', 'sun', 'hat', 'pig', 'bus', 'bed', 'cup', 'fox', 'hen', 'bat', 'bug', 'pen', 'van',
    'map', 'web', 'nut', 'leg', 'bin', 'rat', 'box'];
  const WORDS_4 = ['fish', 'frog', 'duck', 'ship', 'star', 'moon', 'tree', 'book', 'cake', 'ball', 'bird', 'bear',
    'lion', 'boat', 'goat', 'sock', 'shoe', 'drum', 'bell', 'ring', 'milk', 'crab', 'egg', 'bee', 'cow', 'key',
    'car', 'ant', 'owl'];
  const WORDS_LONG = ['sheep', 'horse', 'house', 'mouse', 'snake', 'train', 'plane', 'apple', 'pizza', 'clock',
    'spoon', 'bread', 'snail', 'whale', 'shark', 'tiger', 'zebra', 'robot', 'lemon', 'cheese', 'grapes', 'carrot',
    'flower', 'rocket', 'dragon', 'spider', 'monkey', 'rabbit', 'turtle', 'banana', 'guitar', 'rainbow',
    'penguin', 'giraffe', 'octopus', 'elephant', 'dinosaur', 'butterfly', 'umbrella'];

  // Words whose first letter makes its plain sound.
  const INITIALS = ['apple', 'ant', 'ball', 'banana', 'bus', 'bed', 'cat', 'cup', 'car', 'cow', 'dog', 'duck',
    'drum', 'egg', 'elephant', 'fish', 'frog', 'fox', 'goat', 'guitar', 'hat', 'hen', 'house', 'horse', 'key',
    'kangaroo', 'lion', 'leg', 'lemon', 'moon', 'monkey', 'mouse', 'milk', 'nut', 'nose', 'octopus', 'orange',
    'pig', 'pizza', 'penguin', 'pen', 'queen', 'rabbit', 'rocket', 'robot', 'rainbow', 'ring', 'sun', 'sock',
    'snake', 'spider', 'star', 'tiger', 'tree', 'turtle', 'train', 'umbrella', 'van', 'violin', 'whale', 'web',
    'watch', 'zebra'];
  const FINALS = ['cat', 'dog', 'sun', 'pig', 'bus', 'bed', 'cup', 'hen', 'bug', 'van', 'map', 'web', 'leg',
    'drum', 'frog', 'ship', 'moon', 'book', 'crab', 'boat', 'goat', 'bird', 'milk', 'train', 'robot', 'lemon'];

  const LETTERS = 'abcdefghijklmnopqrstuvwxyz'.split('');
  const EARLY_LETTERS = 's a t p i n m d g o c k e u r h b f l'.split(' ');
  const VOWELS = ['a', 'e', 'i', 'o', 'u'];
  const LOOKALIKES = { b: ['d', 'p', 'q'], d: ['b', 'p', 'q'], p: ['q', 'b', 'd'], q: ['p', 'b', 'd'],
    m: ['n', 'w'], n: ['m', 'u', 'h'], u: ['n', 'v'], i: ['l', 'j'], l: ['i', 't'], f: ['t'], t: ['f', 'l'],
    v: ['w', 'u'], w: ['v', 'm'], a: ['o', 'e'], o: ['a', 'c'], c: ['o', 'e'], e: ['c', 'a'], h: ['n', 'b'],
    g: ['q', 'y'], y: ['g', 'v'], s: ['z'], z: ['s'], j: ['i'], k: ['x'], x: ['k'], r: ['n'] };
  const SAME_SOUND = { c: ['k', 'q'], k: ['c', 'q'], q: ['c', 'k'] };

  // Words with one grapheme to find. [word, grapheme]; the first match is blanked.
  const GRAPHEME_SETS = {
    consonant: {
      options: ['sh', 'ch', 'th', 'ng', 'ck', 'qu'],
      words: [['ship', 'sh'], ['sheep', 'sh'], ['shark', 'sh'], ['shell', 'sh'], ['fish', 'sh'], ['shoe', 'sh'],
        ['chick', 'ch'], ['cheese', 'ch'], ['three', 'th'], ['tooth', 'th'],
        ['ring', 'ng'], ['duck', 'ck'], ['sock', 'ck'], ['clock', 'ck'], ['queen', 'qu']],
    },
    vowel1: {
      options: ['ai', 'ee', 'oa', 'oo', 'ar', 'or'],
      words: [['rain', 'ai'], ['train', 'ai'], ['snail', 'ai'], ['bee', 'ee'], ['tree', 'ee'], ['sheep', 'ee'],
        ['queen', 'ee'], ['boat', 'oa'], ['goat', 'oa'], ['coat', 'oa'], ['moon', 'oo'], ['spoon', 'oo'],
        ['car', 'ar'], ['star', 'ar'], ['shark', 'ar'], ['corn', 'or'], ['fork', 'or'], ['horse', 'or']],
    },
    vowel2: {
      options: ['igh', 'ow', 'oi', 'ir', 'ou', 'ay', 'ea', 'oy', 'ur', 'aw', 'ew'],
      words: [['light', 'igh'], ['night', 'igh'], ['cow', 'ow'], ['owl', 'ow'], ['crown', 'ow'], ['flower', 'ow'],
        ['bird', 'ir'], ['girl', 'ir'], ['house', 'ou'], ['mouse', 'ou'], ['cloud', 'ou'],
        ['toy', 'oy'], ['boy', 'oy'], ['turtle', 'ur']],
    },
  };
  // Graphemes that can say the same thing must never be offered together.
  const PHONEME = { ai: 'A', ay: 'A', ee: 'E', ea: 'E', igh: 'I', oa: 'O', oo: 'U', ew: 'U', ow: 'OW', ou: 'OW',
    oi: 'OI', oy: 'OI', ar: 'AR', or: 'OR', aw: 'OR', ir: 'ER', ur: 'ER', sh: 'SH', ch: 'CH', th: 'TH',
    ng: 'NG', ck: 'K', qu: 'KW' };

  const RHYMES = [
    ['cat', 'hat', 'bat', 'mat', 'rat'], ['dog', 'log', 'fog', 'frog'], ['sun', 'bun', 'run', 'fun'],
    ['hen', 'pen', 'ten', 'men'], ['pig', 'big', 'dig', 'wig'], ['bee', 'tree', 'see', 'three'],
    ['cake', 'snake', 'lake', 'rake'], ['boat', 'goat', 'coat'], ['car', 'star', 'jar', 'far'],
    ['king', 'ring', 'sing', 'wing'], ['bell', 'shell', 'well', 'tell'], ['sock', 'clock', 'rock', 'lock'],
    ['book', 'hook', 'cook', 'look'], ['moon', 'spoon', 'soon'], ['house', 'mouse'], ['fox', 'box'],
    ['bed', 'red', 'fed'], ['bug', 'mug', 'rug', 'hug'], ['van', 'man', 'pan', 'fan'], ['ship', 'chip', 'zip', 'lip'],
  ];
  const HARD_RHYMES = [
    ['light', 'kite', 'night', 'bite', 'white'], ['train', 'plane', 'rain', 'crane'],
    ['bear', 'chair', 'hair', 'pear', 'square'], ['bed', 'head', 'bread', 'said'], ['shoe', 'blue', 'two', 'zoo'],
    ['fox', 'socks', 'box', 'clocks'], ['bee', 'sea', 'key', 'me'], ['door', 'four', 'more', 'floor'],
    ['boat', 'note', 'goat', 'wrote'], ['moon', 'June', 'spoon', 'tune'], ['bird', 'word', 'herd', 'third'],
    ['snow', 'toe', 'go', 'blow'], ['cow', 'now', 'how'], ['eight', 'gate', 'late', 'wait'],
  ];

  const TRICKY_1 = ['the', 'to', 'I', 'no', 'go', 'he', 'she', 'we', 'me', 'be', 'was', 'my', 'you', 'they',
    'all', 'are', 'her', 'into'];
  const TRICKY_2 = ['said', 'have', 'like', 'some', 'come', 'were', 'there', 'little', 'one', 'do', 'when',
    'out', 'what', 'want', 'where', 'who', 'because', 'could', 'people', 'water', 'friend', 'school', 'once',
    'again', 'their', 'thought'];

  const SENTENCES = [
    ['A fish can ___.', 'swim', ['read', 'hop', 'clap']],
    ['We read a ___.', 'book', ['sock', 'tree', 'moon']],
    ['The sun is ___.', 'hot', ['wet', 'cold', 'green']],
    ['Ice is ___.', 'cold', ['hot', 'soft', 'loud']],
    ['A frog can ___.', 'jump', ['fly', 'read', 'draw']],
    ['I sleep in a ___.', 'bed', ['bus', 'cup', 'pond']],
    ['Cows give us ___.', 'milk', ['eggs', 'jam', 'wool']],
    ['Hens lay ___.', 'eggs', ['milk', 'socks', 'books']],
    ['We see the moon at ___.', 'night', ['lunch', 'noon', 'school']],
    ['Grass is ___.', 'green', ['red', 'blue', 'pink']],
    ['A week has seven ___.', 'days', ['legs', 'hats', 'cats']],
    ['You wear shoes on your ___.', 'feet', ['hands', 'head', 'ears']],
    ['A spider has eight ___.', 'legs', ['wings', 'tails', 'noses']],
    ['Bees make ___.', 'honey', ['milk', 'bread', 'jam']],
    ['You hear with your ___.', 'ears', ['eyes', 'toes', 'knees']],
    ['You see with your ___.', 'eyes', ['ears', 'toes', 'hands']],
    ['Rain falls from the ___.', 'clouds', ['grass', 'sea', 'road']],
    ['A baby dog is a ___.', 'puppy', ['kitten', 'lamb', 'chick']],
    ['A baby cat is a ___.', 'kitten', ['puppy', 'calf', 'duckling']],
    ['We brush our ___.', 'teeth', ['knees', 'elbows', 'ears']],
    ['The ship sails on the ___.', 'sea', ['road', 'hill', 'roof']],
    ['A train runs on a ___.', 'track', ['river', 'cloud', 'wall']],
    ['Plants need water and ___.', 'light', ['sweets', 'toys', 'socks']],
    ['Snow is ___.', 'white', ['black', 'green', 'red']],
    ['A triangle has three ___.', 'sides', ['wheels', 'legs', 'eyes']],
    ['We eat soup with a ___.', 'spoon', ['comb', 'brush', 'pen']],
    ['The opposite of big is ___.', 'small', ['tall', 'huge', 'fast']],
    ['The opposite of up is ___.', 'down', ['over', 'high', 'top']],
    ['The opposite of hot is ___.', 'cold', ['wet', 'soft', 'loud']],
    ['The cat sat on the ___.', 'mat', ['sun', 'sky', 'sea']],
  ];

  const WHICH_ONE = [
    ['Which one can fly?', 'bird', ['fish', 'dog', 'snail']],
    ['Which one is a fruit?', 'apple', ['carrot', 'cheese', 'bread']],
    ['Which one lives in the sea?', 'whale', ['cow', 'hen', 'monkey']],
    ['Which one has wheels?', 'bus', ['boat', 'horse', 'bed']],
    ['Which one do we wear?', 'sock', ['cake', 'bell', 'book']],
    ['Which one tells the time?', 'clock', ['spoon', 'sock', 'drum']],
    ['Which one is in the sky at night?', 'moon', ['tree', 'fish', 'shoe']],
    ['Which one has stripes?', 'zebra', ['elephant', 'pig', 'sheep']],
    ['Which one has a long neck?', 'giraffe', ['pig', 'mouse', 'crab']],
    ['Which one has eight legs?', 'spider', ['cat', 'duck', 'fish']],
    ['Which one can you eat?', 'pizza', ['shoe', 'rocket', 'bell']],
    ['Which one goes into space?', 'rocket', ['bus', 'boat', 'train']],
    ['Which one says quack?', 'duck', ['cow', 'pig', 'dog']],
    ['Which one says moo?', 'cow', ['duck', 'cat', 'hen']],
    ['Which one has a trunk?', 'elephant', ['tiger', 'rabbit', 'penguin']],
    ['Which one grows in the ground?', 'carrot', ['cheese', 'bread', 'milk']],
    ['Which one can you read?', 'book', ['ball', 'cake', 'drum']],
    ['Which one gives us milk?', 'cow', ['frog', 'spider', 'fish']],
    ['Which one has no legs?', 'snake', ['dog', 'hen', 'crab']],
    ['Which one is yellow?', 'banana', ['frog', 'pig', 'whale']],
  ];

  // ---------- NUMBERS ----------
  const countRows = (emoji, n) => {
    const per = n > 10 ? 10 : n > 5 ? 5 : n;
    const rows = [];
    for (let i = 0; i < n; i += per) rows.push(emoji.repeat(Math.min(per, n - i)));
    return rows.join('\n');
  };

  function qCount(min, max, n) {
    const ans = rnd(min, max);
    return make({
      text: 'How many?', say: 'How many? Count them!', visual: countRows(pick(COUNTERS), ans),
      size: ans > 10 ? 'sm' : ans > 5 ? 'md' : 'lg', reveal: String(ans), revealSay: String(ans),
    }, ans, nearNumbers(ans, { min: 1 }), n);
  }
  function qFindNumber(min, max, n) {
    const ans = rnd(min, max);
    return make({
      text: 'Find the number', say: 'Find the number ' + ans, visual: String(ans), size: 'xl',
      reveal: String(ans), revealSay: String(ans),
    }, ans, nearNumbers(ans), n);
  }
  function qNumberWord(min, max, n) {
    const ans = rnd(min, max);
    return make({
      text: 'Read the number word', say: 'Read the word. Zap the number!', visual: numberWord(ans), size: 'xl',
      reveal: numberWord(ans) + ' = ' + ans, revealSay: String(ans),
    }, ans, nearNumbers(ans), n);
  }
  function qOneMoreLess(min, max, n, step) {
    const more = Math.random() < 0.5;
    const base = rnd(Math.max(min, more ? min : step), more ? max - step : max);
    const ans = more ? base + step : base - step;
    const words = (step === 1 ? 'one' : 'ten') + (more ? ' more than ' : ' less than ') + base;
    return make({
      text: (step === 1 ? '1' : '10') + (more ? ' more than' : ' less than'), say: 'What is ' + words + '?',
      visual: String(base), size: 'xl', reveal: ans + ' is ' + words, revealSay: ans + ' is ' + words,
    }, ans, [more ? base - step : base + step, base, ...nearNumbers(ans)], n);
  }
  function qBiggest(min, max, n) {
    const big = Math.random() < 0.5;
    const set = new Set();
    while (set.size < n) set.add(rnd(min, max));
    const nums = [...set].sort((a, b) => a - b);
    const ans = big ? nums[nums.length - 1] : nums[0];
    const word = big ? 'biggest' : 'smallest';
    return make({
      text: 'Zap the ' + word + ' number!', say: 'Zap the ' + word + ' number!', visual: big ? '🐘' : '🐭',
      size: 'lg', reveal: ans + ' is the ' + word, revealSay: ans + ' is the ' + word,
    }, ans, shuffle(nums.filter((x) => x !== ans)), n);
  }
  function qSequence(n, steps, maxStart) {
    const step = pick(steps);
    const start = step * rnd(step === 1 ? 1 : 0, maxStart);
    const seq = [0, 1, 2, 3].map((i) => start + i * step);
    const gap = rnd(1, 3);
    const ans = seq[gap];
    const shown = seq.map((v, i) => (i === gap ? '?' : v)).join('  ');
    return make({
      text: 'Which number is missing?', say: 'Which number is missing?', visual: shown, size: 'lg',
      reveal: seq.join('  '), revealSay: seq.join(', '),
    }, ans, [ans + step, ans - step, ...nearNumbers(ans)].filter((x) => x >= 0 && !seq.includes(x)), n);
  }
  function qTensOnes(n) {
    const t = rnd(1, 9), u = rnd(1, 9);
    const ans = t * 10 + u;
    const words = t + (t === 1 ? ' ten' : ' tens') + ' and ' + u + (u === 1 ? ' one' : ' ones');
    return make({
      text: 'What number is this?', say: 'What number is ' + words + '?', visual: words, size: 'md',
      reveal: words + ' = ' + ans, revealSay: words + ' makes ' + ans,
    }, ans, [u * 10 + t, t + u, ...nearNumbers(ans)], n);
  }

  // ---------- MATHS ----------
  function qAddPictures(max, n) {
    const a = rnd(1, max - 1), b = rnd(1, max - a);
    const e = pick(COUNTERS);
    return make({
      text: 'How many altogether?', say: a + ' add ' + b + '. How many altogether?',
      visual: e.repeat(a) + '  +  ' + e.repeat(b), size: a + b > 7 ? 'sm' : 'md',
      reveal: a + ' + ' + b + ' = ' + (a + b), revealSay: a + ' add ' + b + ' is ' + (a + b),
    }, a + b, nearNumbers(a + b, { min: 1 }), n);
  }
  function qAdd(maxSum, n, minPart) {
    const a = rnd(minPart, maxSum - minPart), b = rnd(minPart, maxSum - a);
    return make({
      text: 'Zap the answer!', say: 'What is ' + a + ' add ' + b + '?', visual: a + ' + ' + b + ' = ?', size: 'xl',
      reveal: a + ' + ' + b + ' = ' + (a + b), revealSay: a + ' add ' + b + ' is ' + (a + b),
    }, a + b, nearNumbers(a + b), n);
  }
  function qSub(maxFrom, n) {
    const a = rnd(2, maxFrom), b = rnd(1, a - (a > 3 ? 1 : 0));
    return make({
      text: 'Zap the answer!', say: 'What is ' + a + ' take away ' + b + '?', visual: a + ' − ' + b + ' = ?',
      size: 'xl', reveal: a + ' − ' + b + ' = ' + (a - b), revealSay: a + ' take away ' + b + ' is ' + (a - b),
    }, a - b, [a + b, ...nearNumbers(a - b)], n);
  }
  function qDouble(max, n) {
    const a = rnd(1, max);
    return make({
      text: 'Double it!', say: 'What is double ' + a + '?', visual: 'double ' + a, size: 'xl',
      reveal: a + ' + ' + a + ' = ' + (a * 2), revealSay: 'Double ' + a + ' is ' + (a * 2),
    }, a * 2, [a, a + 2, ...nearNumbers(a * 2)], n);
  }
  function qHalf(max, n) {
    const a = rnd(1, max);
    return make({
      text: 'Halve it!', say: 'What is half of ' + (a * 2) + '?', visual: 'half of ' + (a * 2), size: 'xl',
      reveal: 'half of ' + (a * 2) + ' = ' + a, revealSay: 'Half of ' + (a * 2) + ' is ' + a,
    }, a, [a * 2, ...nearNumbers(a, { min: 1 })], n);
  }
  function qBond(total, n) {
    const a = rnd(0, total), ans = total - a;
    return make({
      text: 'Make ' + total + '!', say: a + ' add what makes ' + total + '?', visual: a + ' + ? = ' + total,
      size: 'xl', reveal: a + ' + ' + ans + ' = ' + total, revealSay: a + ' add ' + ans + ' makes ' + total,
    }, ans, [a, ...nearNumbers(ans)].filter((x) => x <= total), n);
  }
  function qTimes(tables, n) {
    const t = pick(tables), m = rnd(1, 12);
    const ans = t * m;
    return make({
      text: 'Times tables!', say: 'What is ' + m + ' times ' + t + '?', visual: m + ' × ' + t + ' = ?', size: 'xl',
      reveal: m + ' × ' + t + ' = ' + ans, revealSay: m + ' times ' + t + ' is ' + ans,
    }, ans, shuffle([ans + t, ans - t, ans + m, ans - m, ans + 1, ans - 1, ans + 2 * t, m + t])
      .filter((x) => x > 0), n);
  }
  function qTwoDigit(n) {
    const add = Math.random() < 0.5;
    const b = pick([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 20, 30]);
    const a = add ? rnd(11, 99 - b) : rnd(b + 10, 99);
    const ans = add ? a + b : a - b;
    const sign = add ? ' + ' : ' − ', word = add ? ' add ' : ' take away ';
    return make({
      text: 'Zap the answer!', say: 'What is ' + a + word + b + '?', visual: a + sign + b + ' = ?', size: 'xl',
      reveal: a + sign + b + ' = ' + ans, revealSay: a + word + b + ' is ' + ans,
    }, ans, [add ? a - b : a + b, ans + 10, ans - 10, ...nearNumbers(ans)].filter((x) => x >= 0), n);
  }

  // ---------- LETTERS ----------
  const letterWrongs = (ans, pool) => {
    const banned = SAME_SOUND[ans] || [];
    return [...shuffle(LOOKALIKES[ans] || []).slice(0, 1), ...shuffle(pool)]
      .filter((l) => l !== ans && !banned.includes(l));
  };
  // Words grouped by first sound, for "which one starts the same?". c and k share a sound; words that
  // open with tr or dr are left out because the first sound is hard to hear.
  const SOUND_GROUPS = (() => {
    const groups = {};
    for (const w of INITIALS) {
      if (/^(tr|dr)/.test(w)) continue;
      const key = w[0] === 'k' ? 'c' : w[0];
      (groups[key] = groups[key] || []).push(w);
    }
    return Object.keys(groups).filter((k) => groups[k].length > 1).map((k) => groups[k]);
  })();
  /* No letters on screen: the child listens for the first sound. The game reads the options aloud. */
  function qStartsLike(n) {
    const groups = sample(SOUND_GROUPS, n);
    const [word, mate] = sample(groups[0], 2);
    return make({
      text: 'Which one starts the same?', say: 'Which one starts like ' + word + '?', listOptions: true,
      visual: pic(word), size: 'xl', reveal: pic(word) + ' ' + word + '   ' + pic(mate) + ' ' + mate,
      revealSay: word + ' and ' + mate + ' start with the same sound',
    }, picChoice(mate), groups.slice(1).map((g) => picChoice(pick(g))), n);
  }
  function qFindLetter(pool, n) {
    const ans = pick(pool);
    return make({
      text: 'Find the letter', say: 'Find the letter ' + ans.toUpperCase() + '.', visual: ans, size: 'xl',
      reveal: ans, revealSay: ans.toUpperCase(),
    }, ans, letterWrongs(ans, pool), n);
  }
  function qCaseMatch(n) {
    const ans = pick(LETTERS);
    const upperShown = Math.random() < 0.6;
    const show = (l) => (upperShown ? l : l.toUpperCase());
    return make({
      text: upperShown ? 'Find the small letter' : 'Find the capital letter',
      say: upperShown ? 'Find the small letter that matches.' : 'Find the capital letter that matches.',
      visual: upperShown ? ans.toUpperCase() : ans, size: 'xl',
      reveal: ans.toUpperCase() + ' ' + ans, revealSay: ans.toUpperCase(),
    }, { label: show(ans), code: ans }, letterWrongs(ans, LETTERS).map((l) => ({ label: show(l), code: l })), n);
  }
  function qInitial(n, early) {
    const pool = early ? INITIALS.filter((w) => EARLY_LETTERS.includes(w[0])) : INITIALS;
    const w = pick(pool);
    return make({
      text: 'What does it start with?', say: 'What letter does ' + w + ' start with?', visual: pic(w), size: 'xl',
      reveal: pic(w) + ' ' + w, revealSay: w + ' starts with ' + w[0].toUpperCase(),
    }, w[0], letterWrongs(w[0], early ? EARLY_LETTERS : LETTERS), n);
  }
  function qFinal(n) {
    const w = pick(FINALS);
    const ans = w[w.length - 1];
    return make({
      text: 'What does it end with?', say: 'What letter does ' + w + ' end with?', visual: pic(w), size: 'xl',
      reveal: pic(w) + ' ' + w, revealSay: w + ' ends with ' + ans.toUpperCase(),
    }, ans, letterWrongs(ans, LETTERS).filter((l) => l !== w[0]), n);
  }
  function qAlphabet(n) {
    const i = rnd(0, 23);
    const seq = LETTERS.slice(i, i + 3);
    const gap = rnd(0, 2);
    const ans = seq[gap];
    return make({
      text: 'Which letter is missing?', say: 'Which letter is missing from the alphabet?',
      visual: seq.map((l, k) => (k === gap ? '?' : l)).join('  '), size: 'xl',
      reveal: seq.join('  '), revealSay: seq.map((l) => l.toUpperCase()).join(', '),
    }, ans, shuffle(LETTERS.slice(Math.max(0, i - 3), i + 6)).filter((l) => !seq.includes(l)), n);
  }
  function qSpokenLetter(n) {
    const ans = pick(LETTERS);
    return make({
      text: 'Listen! Which letter?', say: 'Find the letter ' + ans.toUpperCase() + '.', visual: '🔊', size: 'xl',
      reveal: ans, revealSay: ans.toUpperCase(), needsVoice: true,
    }, ans, letterWrongs(ans, LETTERS), n);
  }

  // ---------- PHONICS ----------
  const gapped = (w, at, len) => w.slice(0, at) + '_'.repeat(Math.max(len, 1)) + w.slice(at + len);
  function qMissingLetter(n) {
    const w = pick(CVC);
    const pos = pick([0, 1, 1, 2]);
    const ans = w[pos];
    const pool = pos === 1 ? VOWELS : LETTERS.filter((l) => !VOWELS.includes(l) && !'qxyjwz'.includes(l));
    const banned = SAME_SOUND[ans] || [];
    const wrong = shuffle(pool).filter((l) => !banned.includes(l));
    return make({
      text: 'Which sound is missing?', say: 'Which sound is missing in ' + w + '?',
      visual: pic(w) + '  ' + gapped(w, pos, 1).split('').join(' '), size: 'xl',
      reveal: pic(w) + '  ' + w, revealSay: w,
    }, ans, wrong, n);
  }
  function qGrapheme(setName, n) {
    const set = GRAPHEME_SETS[setName];
    const [w, g] = pick(set.words);
    const at = w.indexOf(g);
    const used = new Set([PHONEME[g]]);
    const wrong = [];
    for (const o of shuffle(set.options)) {
      if (used.has(PHONEME[o])) continue;
      // One option per sound, so no wrong answer spells the same word another way.
      used.add(PHONEME[o]);
      wrong.push(o);
    }
    return make({
      text: 'Which sound is missing?', say: 'Which sound is missing in ' + w + '?',
      visual: pic(w) + '  ' + gapped(w, at, g.length), size: 'xl',
      reveal: pic(w) + '  ' + w, revealSay: w,
    }, g, wrong, n);
  }
  function qRhyme(n, families) {
    const fams = sample(families, n);
    const [word, mate] = sample(fams[0], 2);
    const wrong = fams.slice(1).map((f) => pick(f));
    return make({
      text: 'Which word rhymes?', say: 'Which word rhymes with ' + word + '?',
      visual: (PICS[word] ? PICS[word] + '  ' : '') + word, size: 'xl',
      reveal: word + '  ' + mate, revealSay: word + ' rhymes with ' + mate,
    }, mate, wrong, n);
  }

  // ---------- READING ----------
  const similarWords = (w, pool) => {
    const others = shuffle(pool.filter((x) => x !== w));
    const score = (x) => (x[0] === w[0] ? 2 : 0) + (x[x.length - 1] === w[w.length - 1] ? 1 : 0)
      + (Math.abs(x.length - w.length) <= 1 ? 1 : 0);
    return others.sort((a, b) => score(b) - score(a));
  };
  function qPictureToWord(pool, n) {
    const w = pick(pool);
    return make({
      text: 'Which word is it?', say: 'Read the words. Which one matches the picture?', visual: pic(w), size: 'xl',
      reveal: pic(w) + '  ' + w, revealSay: w,
    }, w, similarWords(w, pool), n);
  }
  function qWordToPicture(pool, n) {
    const w = pick(pool);
    return make({
      text: 'Read it. Zap the picture!', say: 'Read the word. Zap the picture!', visual: w, size: 'xl',
      reveal: pic(w) + '  ' + w, revealSay: w,
    }, picChoice(w), shuffle(pool.filter((x) => x !== w && PICS[x] !== PICS[w])).map(picChoice), n);
  }
  function qTricky(pool, n) {
    const w = pick(pool);
    return make({
      text: 'Listen! Which word?', say: 'Find the word: ' + w + '.', visual: '🔊', size: 'xl',
      reveal: w, revealSay: w, needsVoice: true,
    }, w, similarWords(w, pool), n);
  }
  function qSentence(n) {
    const [s, a, d] = pick(SENTENCES);
    return make({
      text: 'Read it. Which word fits?', say: 'Read it. Which word fits?', visual: s, size: 'sm',
      reveal: s.replace('___', a), revealSay: s.replace('___', a),
    }, a, shuffle(d), n);
  }
  function qWhichOne(n) {
    const [s, a, d] = pick(WHICH_ONE);
    return make({
      text: 'Read it. Zap the picture!', say: 'Read it, then zap the picture!', visual: s, size: 'sm',
      reveal: pic(a) + '  ' + a, revealSay: a,
    }, picChoice(a), shuffle(d).map(picChoice), n);
  }

  // ---------- topics and levels ----------
  // Each entry is [weight, generator]. Level index: 0 = ages 4-5, 1 = ages 5-6, 2 = ages 7-8.
  const TOPICS = {
    numbers: {
      name: 'Numbers', icon: '🔢', notes: ['count to 10', 'numbers to 20', 'numbers to 100'],
      levels: [
        [[3, () => qCount(1, 6, 3)], [2, () => qFindNumber(0, 10, 3)], [1, () => qCount(5, 10, 3)]],
        [[2, () => qCount(6, 15, 3)], [2, () => qOneMoreLess(0, 20, 3, 1)], [2, () => qNumberWord(0, 12, 3)],
          [2, () => qBiggest(0, 20, 3)], [2, () => qSequence(3, [1], 16)], [1, () => qFindNumber(11, 20, 3)]],
        [[2, () => qBiggest(10, 100, 4)], [2, () => qSequence(4, [2, 5, 10], 8)], [2, () => qTensOnes(4)],
          [2, () => qOneMoreLess(10, 100, 4, 10)], [1, () => qNumberWord(13, 100, 4)],
          [1, () => qOneMoreLess(20, 100, 4, 1)], [1, () => qCount(11, 20, 4)]],
      ],
    },
    maths: {
      name: 'Maths', icon: '➕', notes: ['adding with pictures', 'add and take away to 10', 'facts to 20, times tables'],
      levels: [
        [[3, () => qAddPictures(5, 3)], [1, () => qAddPictures(8, 3)], [1, () => qAdd(5, 3, 1)]],
        [[3, () => qAdd(10, 3, 1)], [2, () => qSub(10, 3)], [2, () => qDouble(5, 3)], [2, () => qBond(10, 3)],
          [1, () => qAddPictures(10, 3)], [1, () => qAdd(20, 3, 2)]],
        [[2, () => qAdd(20, 4, 3)], [2, () => qSub(20, 4)], [3, () => qTimes([2, 5, 10], 4)],
          [1, () => qTimes([3, 4], 4)], [2, () => qTwoDigit(4)], [1, () => qDouble(20, 4)], [1, () => qHalf(12, 4)],
          [1, () => qBond(20, 4)]],
      ],
    },
    letters: {
      name: 'Letters', icon: '🔤', notes: ['first sounds', 'capitals and small letters', 'alphabet order, last sounds'],
      levels: [
        [[3, () => qStartsLike(3)], [2, () => qInitial(3, true)]],
        [[2, () => qCaseMatch(3)], [3, () => qInitial(3, false)], [1, () => qFindLetter(LETTERS, 3)],
          [2, () => qSpokenLetter(3)]],
        [[2, () => qAlphabet(4)], [2, () => qFinal(4)], [2, () => qCaseMatch(4)], [1, () => qSpokenLetter(4)],
          [1, () => qInitial(4, false)]],
      ],
    },
    phonics: {
      name: 'Phonics', icon: '🗣️', notes: ['sounds in short words', 'sh ch th, ai ee igh ow', 'harder sounds and rhymes'],
      levels: [
        [[3, () => qMissingLetter(3)], [1, () => qInitial(3, true)]],
        [[3, () => qGrapheme('consonant', 3)], [3, () => qGrapheme('vowel1', 3)], [2, () => qGrapheme('vowel2', 3)],
          [1, () => qRhyme(3, RHYMES)], [1, () => qMissingLetter(3)]],
        [[3, () => qGrapheme('vowel2', 4)], [2, () => qGrapheme('vowel1', 4)], [1, () => qGrapheme('consonant', 4)],
          [3, () => qRhyme(4, HARD_RHYMES)]],
      ],
    },
    reading: {
      name: 'Reading', icon: '📖', notes: ['short words', 'longer and tricky words', 'sentences'],
      levels: [
        [[3, () => qPictureToWord(CVC, 3)], [1, () => qWordToPicture(CVC, 3)]],
        [[2, () => qWordToPicture(CVC.concat(WORDS_4), 3)], [3, () => qPictureToWord(WORDS_4, 3)],
          [2, () => qTricky(TRICKY_1, 3)], [1, () => qTricky(TRICKY_2, 3)], [1, () => qPictureToWord(WORDS_LONG, 3)]],
        [[3, () => qSentence(4)], [3, () => qWhichOne(4)], [2, () => qTricky(TRICKY_2, 4)],
          [1, () => qPictureToWord(WORDS_LONG, 4)], [1, () => qWordToPicture(WORDS_LONG, 4)]],
      ],
    },
  };
  const TOPIC_IDS = Object.keys(TOPICS);
  const LEVELS = [
    // Ages are a rough guide. Against the England curriculum these are Reception, Year 1 and Year 2.
    { name: 'Cadet', ages: 'about age 4–5', icon: '🐠', seconds: 24 },
    { name: 'Explorer', ages: 'about age 5–6', icon: '🐬', seconds: 18 },
    { name: 'Captain', ages: 'about age 6–8', icon: '⚓', seconds: 14 },
  ];

  const weighted = (entries) => {
    let r = Math.random() * entries.reduce((s, e) => s + e[0], 0);
    for (const e of entries) { r -= e[0]; if (r < 0) return e[1]; }
    return entries[entries.length - 1][1];
  };

  /* One question. `topic` may be 'mix'. `avoid` holds keys of recent questions. */
  function generate(topic, level, opts) {
    const o = Object.assign({ voice: true, avoid: [] }, opts);
    let q = null;
    for (let tries = 0; tries < 30; tries++) {
      const id = topic === 'mix' ? pick(TOPIC_IDS) : topic;
      q = weighted(TOPICS[id].levels[level])();
      q.topic = id;
      q.key = q.visual + '|' + q.choices[q.answer].code;
      if (q.needsVoice && !o.voice) continue;
      if (!o.avoid.includes(q.key)) return q;
    }
    return q;
  }

  const api = { TOPICS, TOPIC_IDS, LEVELS, PREFIX, generate, codeFor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Questions = api;
})(typeof window !== 'undefined' ? window : globalThis);
