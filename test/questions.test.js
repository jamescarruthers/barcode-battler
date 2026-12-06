// Run with: node test/questions.test.js
// Generates many questions for every topic and level and checks each is well formed.
const assert = require('assert');
const Q = require('../js/questions.js');

let count = 0;
for (const topic of [...Q.TOPIC_IDS, 'mix']) {
  for (let level = 0; level < Q.LEVELS.length; level++) {
    for (let i = 0; i < 3000; i++) {
      const q = Q.generate(topic, level, { voice: i % 2 === 0 });
      const where = `${topic} L${level}: ${JSON.stringify(q)}`;
      assert(q.text && q.say && q.visual && q.reveal && q.revealSay, 'missing text: ' + where);
      assert(!/undefined|NaN/.test(JSON.stringify(q)), 'bad value: ' + where);
      assert(q.choices.length === (level === 2 ? 4 : 3), 'wrong number of choices: ' + where);
      assert(q.answer >= 0 && q.answer < q.choices.length, 'no answer: ' + where);
      const codes = q.choices.map((c) => c.code);
      assert(new Set(codes).size === codes.length, 'duplicate codes: ' + where);
      assert(new Set(q.choices.map((c) => c.label)).size === codes.length, 'duplicate labels: ' + where);
      for (const c of q.choices) {
        assert(/^BB[A-Z0-9]+$/.test(c.code), 'unsafe code: ' + where);
        assert(c.code.length <= 14, 'code too long for a small QR: ' + where);
        assert(c.label && c.label !== 'undefined', 'empty label: ' + where);
        if (!c.emoji && /^-?\d+$/.test(c.label)) assert(Number(c.label) >= 0, 'negative number: ' + where);
      }
      if (i % 2) assert(!q.needsVoice, 'voice question without a voice: ' + where);
      count++;
    }
  }
}

// Check the sums by reading the reveal text back.
for (let i = 0; i < 20000; i++) {
  const q = Q.generate('maths', i % 3);
  const m = q.reveal.match(/^(\d+) ([+−×]) (\d+) = (\d+)$/);
  if (!m) continue;
  const [a, b, c] = [Number(m[1]), Number(m[3]), Number(m[4])];
  const want = m[2] === '+' ? a + b : m[2] === '−' ? a - b : a * b;
  assert.strictEqual(c, want, 'wrong sum: ' + q.reveal);
  if (!/\?/.test(q.visual.split('=')[0])) assert.strictEqual(q.choices[q.answer].label, String(c), q.reveal);
}
console.log('ok:', count, 'questions checked');
