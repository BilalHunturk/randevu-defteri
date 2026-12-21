import { BAR_HEIGHT, barGeometry, hoveredIndex, leavesBarTowardStrip, placeBar, placeFirmBar, reactionsFor, REACTIONS } from './reactionGeometry';

const SCREEN = { width: 400, height: 800 };

test('çubuk parmağın üstünde açılır; üst kenara yakınsa altında', () => {
  const above = placeBar(500, SCREEN.height, 40);
  expect(above + BAR_HEIGHT).toBeLessThan(500);
  const below = placeBar(100, SCREEN.height, 40);
  expect(below).toBeGreaterThan(100);
  expect(below + BAR_HEIGHT).toBeLessThanOrEqual(SCREEN.height);
});

test('sıra soldan sağa: Gelmedi, Tamamlandı, İptal, Sil', () => {
  expect(REACTIONS).toEqual(['noShow', 'done', 'cancelled', 'delete']);
});

test('parmak çubuğun üstüne gelince altındaki seçenek bulunur', () => {
  const g = barGeometry(SCREEN.width, 300);
  const y = g.top + g.height / 2;
  const step = g.width / REACTIONS.length;
  expect(hoveredIndex(g, g.left + step * 0.5, y)).toBe(0);
  expect(hoveredIndex(g, g.left + step * 1.5, y)).toBe(1);
  expect(hoveredIndex(g, g.left + step * 3.5, y)).toBe(3);
});

test('çubuğun biraz altı ve üstü de sayılır', () => {
  const g = barGeometry(SCREEN.width, 300);
  expect(hoveredIndex(g, 200, g.top - 20)).not.toBeNull();
  expect(hoveredIndex(g, 200, g.top + g.height + 20)).not.toBeNull();
});

test('parmağın ilk bastığı yer seçilmiş sayılmaz', () => {
  const finger = 500;
  const g = barGeometry(SCREEN.width, placeBar(finger, SCREEN.height, 40));
  expect(hoveredIndex(g, 200, finger)).toBeNull();
});

test('çubuğun yanından ya da çok uzağından geçen parmak hiçbir şeyi seçmez', () => {
  const g = barGeometry(SCREEN.width, 300);
  const y = g.top + g.height / 2;
  expect(hoveredIndex(g, g.left - 5, y)).toBeNull();
  expect(hoveredIndex(g, g.left + g.width + 5, y)).toBeNull();
  expect(hoveredIndex(g, 200, g.top - 120)).toBeNull();
});

test('firma kartında beş seçenek, düz randevuda dört', () => {
  expect(reactionsFor(true)).toEqual(['done', 'tomorrow', 'waiting', 'pickDay', 'delete']);
  expect(reactionsFor(false)).toEqual(REACTIONS);
});

test('beş seçenekte parmağın altındaki seçenek doğru bulunur', () => {
  const g = barGeometry(SCREEN.width, 300);
  const y = g.top + g.height / 2;
  const step = g.width / 5;
  expect(hoveredIndex(g, g.left + step * 0.5, y, 5)).toBe(0);
  expect(hoveredIndex(g, g.left + step * 2.5, y, 5)).toBe(2);
  expect(hoveredIndex(g, g.left + step * 4.5, y, 5)).toBe(4);
  expect(hoveredIndex(g, g.left + g.width - 1, y, 5)).toBe(4);
});

describe('kartı hafta şeridine sürükleme', () => {
  const STRIP_BOTTOM = 200;

  test('çubuğun üstünde kalan parmak şeride gitmiş sayılmaz', () => {
    const g = barGeometry(SCREEN.width, 300);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, g.top + 10)).toBe(false);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, g.top - 20)).toBe(false);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, 250)).toBe(false);
  });

  test('şeridin içine giren parmak sayılır', () => {
    const g = barGeometry(SCREEN.width, 300);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, 150)).toBe(true);
  });

  test('çubuk parmağın altına açıldığında da yanlış tetiklenmez', () => {
    const finger = 230;
    const g = barGeometry(SCREEN.width, placeBar(finger, SCREEN.height, 300));
    expect(g.top).toBeGreaterThan(finger);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, finger)).toBe(false);
    expect(leavesBarTowardStrip(g, STRIP_BOTTOM, 200, 205)).toBe(false);
  });
});

test('firma kartının çubuğu hafta şeridinin üstüne açılmaz; şeride sürükleme çubuğa takılmaz', () => {
  const stripBottom = 235;
  const finger = 326;
  const top = placeFirmBar(finger, SCREEN.height, 24, stripBottom);
  expect(top).toBeGreaterThanOrEqual(stripBottom);
  const g = barGeometry(SCREEN.width, top);
  expect(leavesBarTowardStrip(g, stripBottom, 200, 205)).toBe(true);
  // Yer varsa çubuk yine parmağın üstünde açılır.
  expect(placeFirmBar(600, SCREEN.height, 24, stripBottom)).toBe(placeBar(600, SCREEN.height, 24));
});
