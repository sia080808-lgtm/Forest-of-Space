const test = require('node:test');
const assert = require('node:assert/strict');
const Forest = require('../../app/src/main/assets/web/engine');
const Vitals = require('../../app/src/main/assets/web/vitals');
const { Sunlight } = Forest;

function garden(fields = {}) {
  const state = Forest.create(1, 3172026);
  state.started = true;
  state.environment.tutorialDone = true;
  state.recruitment.nextAttempt = 1e9;
  const friend = state.individuals[0];
  Object.assign(friend, { B: 50, nutrition: 50, energy: 60, mood: 60, moodSync: 60 }, fields);
  return { state, friend };
}

test('both care stats trigger immediately outside each level band and preserve emergency thresholds', () => {
  for (const xp of [0, 150]) {
    const { friend } = garden({ xp });
    for (const stat of ['B', 'nutrition']) {
      // water and nutrition each have their own band
      const { lo, hi } = Vitals.band(friend, stat === 'nutrition' ? 'n' : undefined);
      const thresholds = [
        [14.99, [true, true]], [15, [true, true]], [15.01, [true, false]],
        [lo - .01, [true, false]], [lo, [false, false]], [lo + .01, [false, false]],
        [hi - .01, [false, false]], [hi, [false, false]], [hi + .01, [true, false]],
        [85, [true, false]], [85.01, [true, true]]
      ];
      for (const [value, expected] of thresholds) {
        const { cause, halted } = Vitals.photoStatus({ ...friend, [stat]: value });
        assert.deepEqual([!!cause, halted], expected, `${xp} ${stat} ${value}`);
      }
    }
  }
});

test('과습 회복 중에는 적정 상한 아래에서도 바위틈에서 수분이 60 미만까지 마른다', () => {
  const weather = require('../../app/src/main/assets/web/weather-care');
  for (const [wetRecovery, arrived, B, dries] of [
    [true, true, 70, true], [true, true, 60, true], [true, true, 59, false],
    [false, true, 70, false], [true, false, 70, false]
  ]) {
    const { state, friend } = garden({ xp: 115, B, Q: 0, burden: 6, wetRecovery,
      objectArrived: arrived, objectTask: { object: 'crevice', kind: 'rest' } });
    const before = state.ledger.evaporation;
    Vitals.step(state, friend, { light: 0, inside: false, moving: !arrived, held: false, ledger: state.ledger });
    assert.equal(friend.B, B - (dries ? 1 / 60 : 0));
    assert.ok(Math.abs(state.ledger.evaporation - before - (B - friend.B)) < 1e-9);
    weather.physiology(state, friend);
    assert.equal(friend.wetRecovery, wetRecovery && friend.B >= 60);
  }
});

test('leaf damage blocks growth from five and serious recovery also halts photosynthesis', () => {
  const { friend } = garden();
  for (const [damage, expected] of [[4.99, null], [5, '잎 손상'], [29.99, '잎 손상'], [30, '잎 손상 회복 중']]) {
    const { cause, halted } = Vitals.photoStatus({ ...friend, damage });
    assert.equal(cause, expected);
    assert.equal(halted, damage >= 30);
  }
  assert.deepEqual(Vitals.photoStatus({ ...friend, B: 34, leafRecovery: true }),
    { halted: true, cause: '잎 손상 회복 중' });
  assert.deepEqual(Vitals.photoStatus({ ...friend, wetRecovery: true }),
    { halted: true, cause: '뿌리 과습 회복 중' });
});

test('only healthy friends earn growth and sunlight, and healthy maximum-level friends still earn sunlight', () => {
  const examples = [garden(), garden({ damage: 8 }), garden({ nutrition: 72 }), garden({ xp: 150 }), garden({ xp: 150, damage: 8 })];
  for (const { state } of examples) Forest.advance(state, 180);
  const [regular, torn, rich, maxed, maxedTorn] = examples;
  const credit = ({ state }) => Sunlight.balance(state) * Sunlight.unitsPerCoin + state.sunlight.units + (state.sunlight.quarters ?? 0)/4;
  assert.ok(credit(regular) > 0);
  for (const sick of [torn, rich, maxedTorn]) {
    assert.equal(credit(sick), 0);
    assert.equal(sick.friend.growthSeconds, 0);
  }
  assert.ok(credit(maxed) > 0);
  assert.equal(maxed.friend.xp, 150);
});

test('serious damage stops photo water use, growth, and sunlight until recovery clears', () => {
  const { state, friend } = garden({ damage: 31 });
  const light = Forest.light(state, friend);
  const options = { light, inside: false, moving: false, held: false, ledger: state.ledger };
  const photo = Vitals.step(state, friend, options);
  assert.equal(Vitals.photoGrade(state, friend, light, false), null);
  assert.equal(photo.xp, 0);
  assert.equal(photo.water, 0);
  assert.equal(friend.B, 50);
  Forest.advance(state, 45);
  assert.deepEqual(state.sunlight, { balance: 0, units: 0 });
  assert.equal(friend.growthSeconds, 0);
  friend.damage = 19.99;
  assert.equal(friend.leafRecovery, true);
  Forest.step(state);
  assert.equal(friend.leafRecovery, false);
  assert.deepEqual(Vitals.photoStatus(friend), { halted: false, cause: '잎 손상' });
});

test('reward settlement uses the same tick as care and water use, with no delay on recovery', () => {
  const { state, friend } = garden();
  Forest.advance(state, 45);
  // the same margins as before, measured from this friend's own water and nutrition bands
  const water = Vitals.band(friend), food = Vitals.band(friend, 'n');
  const cases = [
    [{ nutrition: food.lo + .001 }, false], [{ B: water.lo + .02 }, false], [{ damage: 5, damageSync: 5 }, false],
    [{ nutrition: food.hi + .001 }, true], [{ B: water.lo - .01, snowWater: 1 }, true]
  ];
  for (const [fields, shouldEarn] of cases) {
    const next = Forest.clone(state);
    const pet = Object.assign(next.individuals[0], fields);
    Forest.step(next);
    assert.equal(!Vitals.photoStatus(pet).cause, shouldEarn);
    assert.equal(pet.growthSeconds > friend.growthSeconds, shouldEarn);
    assert.equal(next.sunlight.units > state.sunlight.units, shouldEarn);
    if (!shouldEarn)assert.ok(pet.energy < friend.energy);
  }
});

test('mild overwatering in daylight consumes water without restoring energy or earning rewards', () => {
  const { state, friend } = garden();
  Forest.advance(state, 45);
  friend.B = 66;
  const energy = friend.energy, water = friend.B, growth = friend.growthSeconds, balance = { ...state.sunlight };
  const sunlight = Forest.light(state, friend);
  assert.ok(Vitals.photoGrade(state, friend, sunlight, false));
  Forest.step(state);
  assert.equal(friend.motion.photosynthesizing, true);
  assert.ok(friend.B < water);
  assert.ok(friend.energy < energy);
  assert.equal(friend.growthSeconds, growth);
  assert.deepEqual(state.sunlight, balance);
});

test('a review save keeps its earned quarter units as sunlight accumulates', () => {
  const { state, friend } = garden();
  state.sunlight = { balance: 0, units: 191, quarters: 3 };
  const loaded = Forest.migrate(Forest.clone(state));
  Sunlight.earn(loaded, [{ id: friend.id, grade: 'good' }]);
  assert.equal(loaded.sunlight.balance, 1);
  assert.equal(loaded.sunlight.units, 15);
  assert.equal(loaded.sunlight.quarters, 3);
  Forest.valid(loaded);
});

test('rest outside rich compost metabolizes nutrition at one point per minute to the fit band', () => {
  const { state, friend } = garden({ B: 55, nutrition: 70, sleepHere: true, nextObjectChoice: 970 });
  state.worldTick = 935;
  Forest.step(state);
  assert.equal(friend.motion.kind, 'sleep');
  assert.ok(Math.abs(friend.nutrition - (70 - 1/60)) < 1e-8);
  const hi = Vitals.band(friend, 'n').hi;
  friend.nutrition = hi + .005;
  Forest.step(state);
  assert.equal(friend.nutrition, hi);
  friend.nutrition = hi + 5;
  state.objects.litter.piles.push({ x: friend.x, y: friend.y, U: 10 });
  Vitals.restNutrition(state, friend);
  assert.equal(friend.nutrition, hi + 5);
});
