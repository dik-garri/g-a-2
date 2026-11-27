// Campaign maps — «Рубеж обороны». World is 1600 x 900 (see js/config.js).
// Shape documented in CONTRACT.md ("Map data"). Owned by the level designer.
//
// Conventions:
//   path[0] is off-screen (spawn), last path point = HQ position.
//   airPath (optional) — helicopter route, ends at HQ; absent → straight line spawn → HQ.
//   decor 'fence': s = length in world px, r = angle (rad). Other point decor: s = scale, r = rotation (rad).
//   decor 'water' / 'cliff': { type, points: [[x, y], ...] } polygons.
//   wave group: { type, count, interval (s between units), delay (s after wave start), hpMult? }.

export const MAPS = [
  {
    id: 'training',
    name: 'Учебный полигон',
    subtitle: 'Обучение основам',
    theme: 'grass',
    startCredits: 300,
    path: [[-40, 200], [370, 200], [420, 250], [420, 600], [470, 650], [750, 650], [800, 600], [800, 300], [850, 250], [1130, 250], [1180, 300], [1180, 650], [1230, 700], [1400, 700], [1450, 650], [1450, 450]],
    slots: [[150, 280], [300, 330], [520, 340], [540, 560], [570, 730], [680, 510], [920, 360], [1060, 340], [1300, 430], [1310, 580]],
    decor: [
      { type: 'tent', x: 213, y: 745, s: 1.09, r: 4.51 },
      { type: 'tent', x: 193, y: 493, s: 0.96, r: 0.56 },
      { type: 'tree', x: 683, y: 151, s: 1, r: 2.62 },
      { type: 'tree', x: 373, y: 785, s: 1.23, r: 3.74 },
      { type: 'tree', x: 357, y: 554, s: 0.91, r: 5.06 },
      { type: 'tree', x: 485, y: 181, s: 0.87, r: 3.34 },
      { type: 'tree', x: 1392, y: 280, s: 0.84, r: 2.7 },
      { type: 'tree', x: 887, y: 721, s: 0.96, r: 4.82 },
      { type: 'tree', x: 161, y: 424, s: 1.02, r: 2.85 },
      { type: 'tree', x: 1087, y: 442, s: 0.89, r: 0.52 },
      { type: 'rock', x: 1129, y: 754, s: 1.24, r: 2.29 },
      { type: 'rock', x: 608, y: 836, s: 0.92, r: 0.79 },
      { type: 'rock', x: 36, y: 504, s: 0.88, r: 4.39 },
      { type: 'sandbags', x: 1152, y: 153, s: 1.13, r: 3.6 },
      { type: 'sandbags', x: 1022, y: 624, s: 0.88, r: 5.93 },
      { type: 'sandbags', x: 1281, y: 828, s: 1.12, r: 5.46 },
      { type: 'bush', x: 1026, y: 476, s: 1.2, r: 3.1 },
      { type: 'bush', x: 945, y: 634, s: 0.92, r: 2.72 },
      { type: 'bush', x: 886, y: 783, s: 1.17, r: 5.23 },
      { type: 'bush', x: 1343, y: 204, s: 1.22, r: 5.55 },
      { type: 'bush', x: 679, y: 366, s: 0.93, r: 3.79 },
      { type: 'bush', x: 1409, y: 339, s: 0.9, r: 1.44 },
      { type: 'crate', x: 718, y: 328, s: 0.98, r: 3.03 },
      { type: 'crate', x: 84, y: 512, s: 0.82, r: 2.8 },
      { type: 'fence', x: 831, y: 809, s: 79, r: 1.57 },
      { type: 'fence', x: 957, y: 473, s: 100, r: 0 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 8, interval: 1.6, delay: 0 }] }, // 1
      { groups: [{ type: 'infantry', count: 12, interval: 1.3, delay: 0 }] }, // 2
      { groups: [{ type: 'infantry', count: 10, interval: 1.2, delay: 0 }, { type: 'fast', count: 2, interval: 3, delay: 10 }] }, // 3
      { groups: [{ type: 'infantry', count: 15, interval: 1, delay: 0 }] }, // 4
      { groups: [{ type: 'fast', count: 5, interval: 2, delay: 0 }, { type: 'infantry', count: 10, interval: 1, delay: 6 }] }, // 5
      { groups: [{ type: 'infantry', count: 18, interval: 0.9, delay: 0 }] }, // 6
      { groups: [{ type: 'infantry', count: 12, interval: 0.8, delay: 0 }, { type: 'fast', count: 6, interval: 1.8, delay: 8 }] }, // 7
      { groups: [{ type: 'infantry', count: 20, interval: 0.8, delay: 0, hpMult: 1.1 }, { type: 'fast', count: 4, interval: 2, delay: 14 }] }, // 8
      { groups: [{ type: 'fast', count: 10, interval: 1.4, delay: 0 }, { type: 'infantry', count: 14, interval: 0.8, delay: 5, hpMult: 1.15 }] }, // 9
      { groups: [{ type: 'infantry', count: 25, interval: 0.7, delay: 0, hpMult: 1.2 }, { type: 'fast', count: 8, interval: 1.5, delay: 10 }] }, // 10
    ],
  },
  {
    id: 'desert',
    name: 'Пустынный аванпост',
    subtitle: 'Длинный маршрут через пески',
    theme: 'desert',
    startCredits: 300,
    path: [[250, -40], [250, 240], [278, 308], [532, 562], [600, 590], [860, 590], [900, 550], [900, 240], [940, 200], [1280, 200], [1320, 240], [1320, 600], [1292, 668], [1208, 752], [1140, 780], [1000, 780]],
    slots: [[330, 210], [170, 310], [400, 300], [570, 470], [780, 470], [1020, 290], [1200, 320], [1230, 550], [1190, 650], [1080, 670], [900, 720]],
    decor: [
      { type: 'wreck', x: 408, y: 80, s: 0.91, r: 1.5 },
      { type: 'wreck', x: 1456, y: 443, s: 0.9, r: 1.74 },
      { type: 'wreck', x: 1396, y: 664, s: 0.85, r: 2.21 },
      { type: 'crater', x: 75, y: 178, s: 0.88, r: 2.37 },
      { type: 'crater', x: 1552, y: 229, s: 1.25, r: 3.76 },
      { type: 'palm', x: 312, y: 663, s: 1.04, r: 0.21 },
      { type: 'palm', x: 782, y: 113, s: 0.98, r: 2.7 },
      { type: 'palm', x: 688, y: 521, s: 1, r: 5.2 },
      { type: 'palm', x: 540, y: 792, s: 1.15, r: 2.93 },
      { type: 'palm', x: 363, y: 130, s: 1.01, r: 3.78 },
      { type: 'tent', x: 1001, y: 71, s: 0.94, r: 0.4 },
      { type: 'tent', x: 69, y: 449, s: 0.92, r: 2.95 },
      { type: 'tent', x: 1551, y: 374, s: 0.96, r: 5.92 },
      { type: 'rock', x: 868, y: 865, s: 0.81, r: 2.63 },
      { type: 'rock', x: 1554, y: 602, s: 1.13, r: 0.92 },
      { type: 'rock', x: 546, y: 231, s: 0.87, r: 3.09 },
      { type: 'rock', x: 199, y: 719, s: 1.06, r: 4.39 },
      { type: 'rock', x: 1146, y: 73, s: 1, r: 1.93 },
      { type: 'rock', x: 684, y: 136, s: 0.82, r: 4.99 },
      { type: 'sandbags', x: 318, y: 760, s: 1.19, r: 0.66 },
      { type: 'sandbags', x: 353, y: 842, s: 1.13, r: 2.27 },
      { type: 'sandbags', x: 848, y: 802, s: 1.17, r: 1.75 },
      { type: 'sandbags', x: 689, y: 753, s: 1.03, r: 6.05 },
      { type: 'crate', x: 251, y: 624, s: 0.98, r: 5 },
      { type: 'crate', x: 287, y: 550, s: 0.84, r: 0.11 },
      { type: 'crate', x: 610, y: 134, s: 1.04, r: 1.88 },
      { type: 'barrel', x: 487, y: 825, s: 1.18, r: 5.75 },
      { type: 'barrel', x: 1168, y: 275, s: 1.22, r: 0.48 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 10, interval: 1.3, delay: 0 }] }, // 1
      { groups: [{ type: 'infantry', count: 10, interval: 1.1, delay: 0, hpMult: 1.01 }, { type: 'fast', count: 3, interval: 2.5, delay: 8, hpMult: 1.01 }] }, // 2
      { groups: [{ type: 'fast', count: 8, interval: 1.6, delay: 0, hpMult: 1.01 }] }, // 3
      { groups: [{ type: 'infantry', count: 18, interval: 0.9, delay: 0, hpMult: 1.07 }] }, // 4
      { groups: [{ type: 'infantry', count: 12, interval: 1, delay: 0, hpMult: 1.02 }, { type: 'fast', count: 6, interval: 1.5, delay: 8, hpMult: 1.02 }] }, // 5
      { groups: [{ type: 'infantry', count: 20, interval: 0.8, delay: 0, hpMult: 1.13 }, { type: 'fast', count: 6, interval: 1.4, delay: 12, hpMult: 1.03 }] }, // 6
      { groups: [{ type: 'heavy', count: 2, interval: 8, delay: 0, hpMult: 1.03 }, { type: 'infantry', count: 12, interval: 1, delay: 3, hpMult: 1.03 }] }, // 7
      { groups: [{ type: 'fast', count: 12, interval: 1, delay: 0, hpMult: 1.14 }, { type: 'infantry', count: 14, interval: 0.8, delay: 6, hpMult: 1.04 }] }, // 8
      { groups: [{ type: 'heavy', count: 3, interval: 6, delay: 0, hpMult: 1.04 }, { type: 'infantry', count: 16, interval: 0.8, delay: 4, hpMult: 1.2 }, { type: 'fast', count: 6, interval: 1.2, delay: 14, hpMult: 1.04 }] }, // 9
      { groups: [{ type: 'infantry', count: 20, interval: 0.7, delay: 0, hpMult: 1.26 }, { type: 'heavy', count: 4, interval: 5, delay: 6, hpMult: 1.05 }, { type: 'fast', count: 8, interval: 1, delay: 16, hpMult: 1.05 }] }, // 10
    ],
  },
  {
    id: 'mountain',
    name: 'Горный перевал',
    subtitle: 'Узкий серпантин, мало позиций',
    theme: 'mountain',
    startCredits: 350,
    path: [[-40, 700], [190, 700], [220, 670], [220, 450], [250, 420], [450, 420], [480, 450], [480, 710], [510, 740], [750, 740], [780, 710], [780, 330], [810, 300], [1010, 300], [1040, 330], [1040, 610], [1070, 640], [1270, 640], [1300, 610], [1300, 170]],
    slots: [[100, 580], [360, 540], [640, 660], [900, 550], [700, 390], [910, 420], [1170, 520], [1180, 300], [1380, 300]],
    decor: [
      { type: 'cliff', points: [[485, 243], [461, 286], [389, 316], [340, 296], [280, 262], [272, 187], [344, 177], [410, 138], [452, 194]] },
      { type: 'cliff', points: [[776, 130], [752, 144], [725, 158], [689, 158], [661, 148], [665, 111], [667, 90], [700, 79], [733, 89], [762, 107]] },
      { type: 'cliff', points: [[1561, 182], [1531, 209], [1499, 235], [1445, 214], [1415, 178], [1415, 147], [1464, 126], [1512, 109], [1546, 145]] },
      { type: 'cliff', points: [[1462, 838], [1422, 873], [1370, 907], [1339, 881], [1306, 855], [1312, 803], [1355, 779], [1411, 782], [1433, 804]] },
      { type: 'cliff', points: [[372, 819], [367, 854], [327, 861], [285, 871], [240, 837], [237, 798], [272, 769], [305, 771], [348, 757], [378, 786]] },
      { type: 'cliff', points: [[1084, 885], [1085, 924], [1029, 926], [981, 913], [955, 891], [954, 860], [962, 836], [1008, 799], [1070, 810], [1103, 833]] },
      { type: 'cliff', points: [[198, 261], [159, 310], [96, 335], [43, 315], [21, 247], [66, 188], [130, 200], [177, 225]] },
      { type: 'cliff', points: [[146, 462], [108, 493], [78, 519], [22, 511], [11, 471], [11, 426], [26, 402], [88, 412], [132, 425]] },
      { type: 'cliff', points: [[1602, 531], [1561, 602], [1479, 612], [1402, 571], [1365, 526], [1417, 477], [1486, 447], [1541, 490]] },
      { type: 'cliff', points: [[610, 92], [578, 135], [537, 128], [515, 122], [484, 95], [479, 67], [522, 48], [572, 39], [602, 55]] },
      { type: 'cliff', points: [[1253, 58], [1251, 95], [1190, 109], [1147, 100], [1134, 73], [1144, 26], [1173, -4], [1221, -3], [1259, 30]] },
      { type: 'cliff', points: [[293, 44], [287, 95], [224, 100], [141, 75], [126, 22], [176, -22], [238, -28], [289, 1]] },
      { type: 'cliff', points: [[720, 265], [702, 296], [671, 304], [638, 300], [626, 268], [638, 248], [660, 226], [688, 232], [713, 244]] },
      { type: 'wreck', x: 1560, y: 390, s: 1.24, r: 4.28 },
      { type: 'pine', x: 208, y: 835, s: 0.99, r: 1.89 },
      { type: 'pine', x: 900, y: 33, s: 0.98, r: 1.65 },
      { type: 'pine', x: 487, y: 869, s: 1.16, r: 1.06 },
      { type: 'pine', x: 321, y: 648, s: 0.93, r: 5.63 },
      { type: 'pine', x: 809, y: 136, s: 0.86, r: 4.08 },
      { type: 'pine', x: 597, y: 375, s: 0.81, r: 5.77 },
      { type: 'pine', x: 936, y: 198, s: 0.87, r: 4.74 },
      { type: 'pine', x: 267, y: 349, s: 0.97, r: 5.03 },
      { type: 'pine', x: 862, y: 751, s: 0.86, r: 4.1 },
      { type: 'pine', x: 667, y: 573, s: 0.87, r: 5.46 },
      { type: 'rock', x: 253, y: 206, s: 1.04, r: 3.62 },
      { type: 'rock', x: 338, y: 160, s: 0.92, r: 1.05 },
      { type: 'rock', x: 1490, y: 272, s: 0.99, r: 5.15 },
      { type: 'rock', x: 1404, y: 141, s: 0.91, r: 3.2 },
      { type: 'rock', x: 1170, y: 399, s: 1.17, r: 0.14 },
      { type: 'rock', x: 1479, y: 811, s: 0.95, r: 4.1 },
      { type: 'rock', x: 269, y: 713, s: 1.11, r: 2.09 },
      { type: 'bush', x: 218, y: 373, s: 1.11, r: 4.01 },
      { type: 'bush', x: 180, y: 334, s: 0.8, r: 1.93 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 12, interval: 1.2, delay: 0, hpMult: 1.1 }] }, // 1
      { groups: [{ type: 'fast', count: 6, interval: 1.8, delay: 0, hpMult: 1.11 }, { type: 'infantry', count: 8, interval: 1.2, delay: 6, hpMult: 1.11 }] }, // 2
      { groups: [{ type: 'heavy', count: 2, interval: 7, delay: 0, hpMult: 1.12 }, { type: 'infantry', count: 10, interval: 1, delay: 4, hpMult: 1.12 }] }, // 3
      { groups: [{ type: 'infantry', count: 20, interval: 0.8, delay: 0, hpMult: 1.19 }] }, // 4
      { groups: [{ type: 'fast', count: 12, interval: 1.1, delay: 0, hpMult: 1.2 }] }, // 5
      { groups: [{ type: 'heavy', count: 4, interval: 5, delay: 0, hpMult: 1.21 }, { type: 'infantry', count: 14, interval: 0.8, delay: 2, hpMult: 1.27 }] }, // 6
      { groups: [{ type: 'infantry', count: 24, interval: 0.7, delay: 0, hpMult: 1.33 }, { type: 'fast', count: 8, interval: 1.2, delay: 10, hpMult: 1.28 }] }, // 7
      { groups: [{ type: 'heavy', count: 5, interval: 4.5, delay: 0, hpMult: 1.29 }, { type: 'fast', count: 10, interval: 1, delay: 8, hpMult: 1.35 }] }, // 8
      { groups: [{ type: 'infantry', count: 26, interval: 0.6, delay: 0, hpMult: 1.42 }, { type: 'heavy', count: 4, interval: 4, delay: 5, hpMult: 1.36 }, { type: 'fast', count: 8, interval: 1, delay: 18, hpMult: 1.42 }] }, // 9
      { groups: [{ type: 'heavy', count: 6, interval: 4, delay: 0, hpMult: 1.49 }, { type: 'infantry', count: 20, interval: 0.6, delay: 3, hpMult: 1.54 }, { type: 'fast', count: 12, interval: 0.9, delay: 14, hpMult: 1.49 }] }, // 10
    ],
  },
  {
    id: 'industrial',
    name: 'Промзона',
    subtitle: 'Петляющий маршрут, первые вертолёты',
    theme: 'industrial',
    startCredits: 400,
    path: [[1250, -40], [1250, 160], [1220, 190], [360, 190], [330, 220], [330, 390], [360, 420], [1240, 420], [1270, 450], [1270, 620], [1240, 650], [420, 650]],
    airPath: [[1640, 560], [1440, 540], [900, 540], [420, 650]],
    slots: [[1180, 280], [1130, 110], [760, 280], [610, 280], [460, 300], [490, 500], [1010, 310], [1130, 530], [1370, 680], [1210, 770], [1000, 560], [870, 540], [760, 540], [620, 540], [510, 770]],
    decor: [
      { type: 'building', x: 1512, y: 727, s: 1.14, r: 4.97 },
      { type: 'building', x: 858, y: 294, s: 1.14, r: 2.03 },
      { type: 'building', x: 903, y: 757, s: 1.04, r: 5.48 },
      { type: 'building', x: 105, y: 321, s: 0.9, r: 4.54 },
      { type: 'building', x: 781, y: 83, s: 1.16, r: 0.42 },
      { type: 'container', x: 663, y: 81, s: 0.84, r: 0.99 },
      { type: 'container', x: 1519, y: 507, s: 1.11, r: 3.65 },
      { type: 'container', x: 1436, y: 427, s: 1.05, r: 4.56 },
      { type: 'container', x: 88, y: 818, s: 1.15, r: 2.3 },
      { type: 'container', x: 1455, y: 857, s: 1.24, r: 1.1 },
      { type: 'container', x: 127, y: 537, s: 0.89, r: 6.24 },
      { type: 'container', x: 235, y: 235, s: 1.18, r: 2.62 },
      { type: 'wreck', x: 788, y: 788, s: 0.94, r: 5.93 },
      { type: 'wreck', x: 1454, y: 107, s: 0.85, r: 0.1 },
      { type: 'fuel_tank', x: 601, y: 747, s: 0.98, r: 1.63 },
      { type: 'fuel_tank', x: 1339, y: 137, s: 0.82, r: 0.67 },
      { type: 'fuel_tank', x: 155, y: 189, s: 1.05, r: 2.95 },
      { type: 'fuel_tank', x: 1511, y: 149, s: 1.01, r: 0.67 },
      { type: 'crate', x: 957, y: 43, s: 0.8, r: 3.6 },
      { type: 'crate', x: 1063, y: 135, s: 1.2, r: 1.73 },
      { type: 'crate', x: 533, y: 570, s: 1.13, r: 4.41 },
      { type: 'crate', x: 1331, y: 427, s: 0.99, r: 2.03 },
      { type: 'barrel', x: 421, y: 50, s: 1.06, r: 0.82 },
      { type: 'barrel', x: 810, y: 360, s: 1.04, r: 5.92 },
      { type: 'barrel', x: 657, y: 830, s: 1.13, r: 2.22 },
      { type: 'barrel', x: 1568, y: 616, s: 0.8, r: 2.18 },
      { type: 'barrel', x: 1520, y: 220, s: 0.95, r: 3.95 },
      { type: 'barrel', x: 1026, y: 110, s: 1.02, r: 0.45 },
      { type: 'fence', x: 202, y: 590, s: 139, r: 1.57 },
      { type: 'fence', x: 896, y: 856, s: 90, r: 0 },
      { type: 'fence', x: 232, y: 429, s: 87, r: 1.57 },
      { type: 'fence', x: 1349, y: 240, s: 132, r: 0 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 14, interval: 1, delay: 0, hpMult: 1.21 }] }, // 1
      { groups: [{ type: 'fast', count: 10, interval: 1.3, delay: 0, hpMult: 1.22 }] }, // 2
      { groups: [{ type: 'infantry', count: 12, interval: 0.9, delay: 0, hpMult: 1.29 }, { type: 'heli', count: 2, interval: 5, delay: 8, hpMult: 1.18 }] }, // 3
      { groups: [{ type: 'heavy', count: 4, interval: 5, delay: 0, hpMult: 1.3 }, { type: 'fast', count: 6, interval: 1.4, delay: 10, hpMult: 1.3 }] }, // 4
      { groups: [{ type: 'heli', count: 4, interval: 3.5, delay: 0, hpMult: 1.26 }, { type: 'infantry', count: 16, interval: 0.8, delay: 2, hpMult: 1.37 }] }, // 5
      { groups: [{ type: 'fast', count: 14, interval: 0.9, delay: 0, hpMult: 1.44 }, { type: 'heavy', count: 3, interval: 5, delay: 6, hpMult: 1.39 }] }, // 6
      { groups: [{ type: 'infantry', count: 26, interval: 0.6, delay: 0, hpMult: 1.51 }, { type: 'heli', count: 4, interval: 3, delay: 10, hpMult: 1.4 }] }, // 7
      { groups: [{ type: 'heavy', count: 6, interval: 4, delay: 0, hpMult: 1.53 }, { type: 'fast', count: 10, interval: 1, delay: 6, hpMult: 1.53 }, { type: 'heli', count: 3, interval: 4, delay: 16, hpMult: 1.47 }] }, // 8
      { groups: [{ type: 'fast', count: 16, interval: 0.8, delay: 0, hpMult: 1.66 }, { type: 'infantry', count: 20, interval: 0.6, delay: 4, hpMult: 1.66 }, { type: 'heli', count: 4, interval: 3, delay: 12, hpMult: 1.54 }] }, // 9
      { groups: [{ type: 'heavy', count: 8, interval: 3.5, delay: 0, hpMult: 1.73 }, { type: 'heli', count: 6, interval: 2.5, delay: 8, hpMult: 1.62 }, { type: 'infantry', count: 14, interval: 0.6, delay: 4, hpMult: 1.79 }, { type: 'fast', count: 12, interval: 0.9, delay: 20, hpMult: 1.73 }] }, // 10
    ],
  },
  {
    id: 'base',
    name: 'Военная база',
    subtitle: 'Тяжёлая техника и авиация',
    theme: 'base',
    startCredits: 400,
    path: [[260, 940], [260, 224], [284, 200], [676, 200], [700, 224], [700, 676], [724, 700], [1126, 700], [1150, 676], [1150, 274], [1174, 250], [1376, 250], [1400, 274], [1400, 520]],
    airPath: [[-40, 90], [500, 450], [1000, 470], [1400, 520]],
    slots: [[340, 760], [180, 660], [370, 600], [340, 360], [420, 280], [570, 310], [780, 320], [620, 460], [820, 590], [1030, 560], [1250, 500], [1240, 170], [1420, 160], [1280, 390]],
    decor: [
      { type: 'hangar', x: 569, y: 553, s: 0.86, r: 0.18 },
      { type: 'hangar', x: 1520, y: 776, s: 1.05, r: 1.33 },
      { type: 'hangar', x: 1025, y: 93, s: 1.13, r: 3.78 },
      { type: 'container', x: 1206, y: 816, s: 1.23, r: 3.16 },
      { type: 'container', x: 1560, y: 318, s: 1.22, r: 5.84 },
      { type: 'container', x: 868, y: 786, s: 0.82, r: 1.33 },
      { type: 'radar', x: 839, y: 243, s: 0.86, r: 5.5 },
      { type: 'radar', x: 912, y: 630, s: 1.14, r: 4.8 },
      { type: 'tent', x: 1001, y: 204, s: 0.9, r: 0.07 },
      { type: 'tent', x: 586, y: 752, s: 0.95, r: 2.2 },
      { type: 'tent', x: 48, y: 173, s: 0.9, r: 0.36 },
      { type: 'tent', x: 551, y: 393, s: 1.06, r: 3.82 },
      { type: 'tent', x: 202, y: 172, s: 0.85, r: 5.24 },
      { type: 'sandbags', x: 1305, y: 175, s: 0.89, r: 3.16 },
      { type: 'sandbags', x: 380, y: 492, s: 0.93, r: 3.9 },
      { type: 'sandbags', x: 58, y: 562, s: 0.85, r: 2.57 },
      { type: 'sandbags', x: 355, y: 839, s: 0.91, r: 1.37 },
      { type: 'sandbags', x: 860, y: 396, s: 0.93, r: 2.63 },
      { type: 'sandbags', x: 813, y: 819, s: 1.16, r: 5.9 },
      { type: 'tank_trap', x: 405, y: 816, s: 1.23, r: 2.39 },
      { type: 'tank_trap', x: 968, y: 265, s: 1.18, r: 3.35 },
      { type: 'tank_trap', x: 35, y: 412, s: 1.14, r: 3.04 },
      { type: 'tank_trap', x: 1300, y: 682, s: 1.08, r: 5.44 },
      { type: 'tank_trap', x: 861, y: 151, s: 0.93, r: 2.89 },
      { type: 'tank_trap', x: 492, y: 458, s: 1.15, r: 2.42 },
      { type: 'crate', x: 1526, y: 148, s: 0.82, r: 0.09 },
      { type: 'crate', x: 1301, y: 330, s: 1.18, r: 0.54 },
      { type: 'crate', x: 1020, y: 832, s: 0.87, r: 0.03 },
      { type: 'crate', x: 1016, y: 378, s: 1.01, r: 2.15 },
      { type: 'fence', x: 76, y: 759, s: 142, r: 1.57 },
      { type: 'fence', x: 356, y: 95, s: 139, r: 0 },
      { type: 'fence', x: 1261, y: 837, s: 94, r: 1.57 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 15, interval: 0.9, delay: 0, hpMult: 1.38 }, { type: 'fast', count: 4, interval: 1.5, delay: 8, hpMult: 1.38 }] }, // 1
      { groups: [{ type: 'heavy', count: 3, interval: 5, delay: 0, hpMult: 1.4 }, { type: 'infantry', count: 11, interval: 0.9, delay: 3, hpMult: 1.4 }] }, // 2
      { groups: [{ type: 'heli', count: 5, interval: 3, delay: 0, hpMult: 1.42 }, { type: 'infantry', count: 6, interval: 1, delay: 2, hpMult: 1.42 }] }, // 3
      { groups: [{ type: 'fast', count: 15, interval: 0.9, delay: 0, hpMult: 1.5 }, { type: 'heavy', count: 2, interval: 6, delay: 8, hpMult: 1.5 }] }, // 4
      { groups: [{ type: 'heavy', count: 5, interval: 4, delay: 0, hpMult: 1.58 }, { type: 'heli', count: 4, interval: 3.5, delay: 6, hpMult: 1.53 }] }, // 5
      { groups: [{ type: 'infantry', count: 25, interval: 0.6, delay: 0, hpMult: 1.67 }, { type: 'heavy', count: 4, interval: 4, delay: 6, hpMult: 1.67 }, { type: 'fast', count: 6, interval: 1.2, delay: 16, hpMult: 1.61 }] }, // 6
      { groups: [{ type: 'heli', count: 8, interval: 2.2, delay: 0, hpMult: 1.69 }, { type: 'fast', count: 11, interval: 1, delay: 5, hpMult: 1.69 }] }, // 7
      { groups: [{ type: 'heavy', count: 8, interval: 3.2, delay: 0, hpMult: 1.78 }, { type: 'infantry', count: 17, interval: 0.6, delay: 4, hpMult: 1.83 }, { type: 'heli', count: 4, interval: 3, delay: 18, hpMult: 1.78 }] }, // 8
      { groups: [{ type: 'fast', count: 17, interval: 0.7, delay: 0, hpMult: 1.92 }, { type: 'heavy', count: 6, interval: 3.5, delay: 5, hpMult: 1.92 }, { type: 'heli', count: 6, interval: 2.5, delay: 14, hpMult: 1.86 }] }, // 9
      { groups: [{ type: 'infantry', count: 17, interval: 0.6, delay: 0, hpMult: 2.07 }, { type: 'boss', count: 1, interval: 1, delay: 6, hpMult: 0.6 }, { type: 'heavy', count: 6, interval: 4, delay: 10, hpMult: 1.95 }, { type: 'heli', count: 5, interval: 3, delay: 18, hpMult: 1.95 }] }, // 10
    ],
  },
  {
    id: 'coast',
    name: 'Береговая оборона',
    subtitle: 'Удар с моря и суши',
    theme: 'coast',
    startCredits: 450,
    path: [[-40, 280], [270, 280], [330, 340], [330, 540], [390, 600], [620, 600], [680, 540], [680, 320], [740, 260], [940, 260], [1000, 320], [1000, 540], [1060, 600], [1240, 600], [1300, 540], [1300, 360], [1360, 300], [1440, 300]],
    airPath: [[520, 960], [560, 640], [900, 420], [1200, 380], [1440, 300]],
    slots: [[130, 380], [410, 290], [240, 400], [420, 460], [320, 660], [480, 690], [520, 520], [600, 440], [800, 180], [840, 370], [920, 440], [1130, 680], [1150, 480], [1380, 450], [1270, 270]],
    decor: [
      { type: 'water', points: [[-20, 755], [150, 742], [330, 768], [520, 745], [720, 770], [900, 748], [1080, 772], [1260, 750], [1440, 766], [1620, 745], [1620, 920], [-20, 920]] },
      { type: 'building', x: 606, y: 232, s: 0.86, r: 2.24 },
      { type: 'building', x: 1435, y: 156, s: 0.83, r: 3.28 },
      { type: 'building', x: 1211, y: 134, s: 1.04, r: 2.43 },
      { type: 'wreck', x: 1566, y: 321, s: 0.98, r: 1.07 },
      { type: 'palm', x: 787, y: 444, s: 1.17, r: 1.32 },
      { type: 'palm', x: 629, y: 675, s: 1.08, r: 3.3 },
      { type: 'palm', x: 1512, y: 218, s: 0.88, r: 5.57 },
      { type: 'palm', x: 666, y: 121, s: 1.2, r: 6.27 },
      { type: 'palm', x: 473, y: 308, s: 0.9, r: 2.41 },
      { type: 'palm', x: 859, y: 637, s: 1.09, r: 4.18 },
      { type: 'palm', x: 1070, y: 373, s: 1.22, r: 0.16 },
      { type: 'rock', x: 255, y: 605, s: 1.05, r: 2.21 },
      { type: 'rock', x: 1230, y: 380, s: 0.94, r: 5.97 },
      { type: 'rock', x: 53, y: 384, s: 1.01, r: 2.98 },
      { type: 'rock', x: 1192, y: 295, s: 1.08, r: 4.62 },
      { type: 'rock', x: 1041, y: 657, s: 0.92, r: 1.45 },
      { type: 'rock', x: 527, y: 86, s: 1.23, r: 3.56 },
      { type: 'sandbags', x: 527, y: 186, s: 1.01, r: 4.1 },
      { type: 'sandbags', x: 501, y: 240, s: 0.97, r: 5.15 },
      { type: 'sandbags', x: 1452, y: 531, s: 1.04, r: 5.9 },
      { type: 'sandbags', x: 44, y: 723, s: 1.01, r: 0.66 },
      { type: 'bush', x: 989, y: 163, s: 1.04, r: 5.38 },
      { type: 'bush', x: 950, y: 42, s: 0.84, r: 1.07 },
      { type: 'tank_trap', x: 1530, y: 740, s: 1.12, r: 2.15 },
      { type: 'tank_trap', x: 848, y: 544, s: 0.97, r: 2.58 },
      { type: 'tank_trap', x: 145, y: 601, s: 1.2, r: 3.62 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 17, interval: 0.8, delay: 0, hpMult: 1.51 }, { type: 'heli', count: 2, interval: 5, delay: 10, hpMult: 1.4 }] }, // 1
      { groups: [{ type: 'fast', count: 13, interval: 1, delay: 0, hpMult: 1.54 }, { type: 'infantry', count: 8, interval: 1, delay: 4, hpMult: 1.54 }] }, // 2
      { groups: [{ type: 'heli', count: 6, interval: 2.6, delay: 0, hpMult: 1.56 }, { type: 'heavy', count: 2, interval: 6, delay: 4, hpMult: 1.56 }] }, // 3
      { groups: [{ type: 'heavy', count: 5, interval: 4, delay: 0, hpMult: 1.7 }, { type: 'fast', count: 8, interval: 1.1, delay: 8, hpMult: 1.7 }] }, // 4
      { groups: [{ type: 'infantry', count: 25, interval: 0.6, delay: 0, hpMult: 1.79 }, { type: 'heli', count: 6, interval: 2.5, delay: 6, hpMult: 1.73 }] }, // 5
      { groups: [{ type: 'fast', count: 17, interval: 0.8, delay: 0, hpMult: 1.87 }, { type: 'heavy', count: 4, interval: 4, delay: 8, hpMult: 1.87 }] }, // 6
      { groups: [{ type: 'heli', count: 11, interval: 1.8, delay: 0, hpMult: 1.9 }, { type: 'infantry', count: 19, interval: 0.6, delay: 3, hpMult: 1.96 }] }, // 7
      { groups: [{ type: 'heavy', count: 8, interval: 3, delay: 0, hpMult: 2.05 }, { type: 'fast', count: 13, interval: 0.9, delay: 6, hpMult: 2.05 }, { type: 'heli', count: 5, interval: 2.5, delay: 16, hpMult: 1.99 }] }, // 8
      { groups: [{ type: 'infantry', count: 27, interval: 0.5, delay: 0, hpMult: 2.2 }, { type: 'heli', count: 8, interval: 2, delay: 4, hpMult: 2.14 }, { type: 'heavy', count: 5, interval: 3.5, delay: 12, hpMult: 2.2 }] }, // 9
      { groups: [{ type: 'heavy', count: 8, interval: 3, delay: 0, hpMult: 2.3 }, { type: 'fast', count: 15, interval: 0.8, delay: 6, hpMult: 2.3 }, { type: 'heli', count: 11, interval: 1.8, delay: 12, hpMult: 2.24 }, { type: 'infantry', count: 6, interval: 0.5, delay: 20, hpMult: 2.36 }] }, // 10
    ],
  },
  {
    id: 'stronghold',
    name: 'Вражеская крепость',
    subtitle: 'Штурм укреплений',
    theme: 'stronghold',
    startCredits: 500,
    path: [[1640, 200], [1330, 200], [1300, 230], [1300, 450], [1279, 501], [1081, 699], [1030, 720], [730, 720], [700, 690], [700, 230], [670, 200], [410, 200], [380, 230], [380, 530], [359, 581], [240, 700]],
    airPath: [[900, -40], [900, 330], [520, 470], [240, 700]],
    slots: [[1480, 120], [1400, 340], [1210, 450], [1060, 590], [960, 640], [840, 800], [820, 600], [630, 770], [620, 570], [620, 360], [780, 270], [540, 290], [290, 310], [460, 360], [290, 520], [400, 660]],
    decor: [
      { type: 'building', x: 66, y: 233, s: 1.05, r: 5.12 },
      { type: 'building', x: 527, y: 607, s: 1.06, r: 0.59 },
      { type: 'building', x: 328, y: 861, s: 1.11, r: 2.38 },
      { type: 'building', x: 1393, y: 757, s: 0.93, r: 1.86 },
      { type: 'building', x: 1155, y: 286, s: 0.9, r: 0.96 },
      { type: 'wreck', x: 568, y: 868, s: 0.83, r: 5.93 },
      { type: 'wreck', x: 1262, y: 39, s: 1.09, r: 0.6 },
      { type: 'wreck', x: 706, y: 836, s: 1.05, r: 1.32 },
      { type: 'wreck', x: 634, y: 484, s: 0.83, r: 1.87 },
      { type: 'crater', x: 501, y: 421, s: 0.95, r: 4.58 },
      { type: 'crater', x: 55, y: 765, s: 0.89, r: 3.74 },
      { type: 'crater', x: 1453, y: 858, s: 0.93, r: 4.14 },
      { type: 'crater', x: 919, y: 578, s: 0.87, r: 0.23 },
      { type: 'crater', x: 293, y: 120, s: 1.12, r: 3.87 },
      { type: 'crater', x: 1353, y: 272, s: 0.89, r: 0.33 },
      { type: 'sandbags', x: 1358, y: 499, s: 1.15, r: 2.64 },
      { type: 'sandbags', x: 225, y: 253, s: 1.21, r: 3.01 },
      { type: 'sandbags', x: 295, y: 237, s: 1.12, r: 6.11 },
      { type: 'sandbags', x: 60, y: 520, s: 0.98, r: 3.72 },
      { type: 'rock', x: 1020, y: 384, s: 1.18, r: 3.62 },
      { type: 'rock', x: 939, y: 39, s: 0.93, r: 2.81 },
      { type: 'rock', x: 1050, y: 247, s: 0.95, r: 5.01 },
      { type: 'tank_trap', x: 1281, y: 825, s: 0.83, r: 1.14 },
      { type: 'tank_trap', x: 891, y: 380, s: 1, r: 3.13 },
      { type: 'tank_trap', x: 1151, y: 73, s: 1.03, r: 2.82 },
      { type: 'tank_trap', x: 734, y: 145, s: 0.96, r: 2.15 },
      { type: 'tank_trap', x: 394, y: 90, s: 1.06, r: 1.51 },
      { type: 'tank_trap', x: 779, y: 813, s: 0.91, r: 5.49 },
      { type: 'tank_trap', x: 142, y: 587, s: 1.05, r: 1.18 },
      { type: 'fence', x: 964, y: 412, s: 140, r: 1.57 },
      { type: 'fence', x: 1234, y: 662, s: 71, r: 0 },
      { type: 'fence', x: 1405, y: 588, s: 92, r: 1.57 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 19, interval: 0.7, delay: 0, hpMult: 1.73 }, { type: 'fast', count: 6, interval: 1.2, delay: 10, hpMult: 1.73 }] }, // 1
      { groups: [{ type: 'heavy', count: 4, interval: 4, delay: 0, hpMult: 1.77 }, { type: 'infantry', count: 8, interval: 0.7, delay: 3, hpMult: 1.77 }, { type: 'heli', count: 3, interval: 3, delay: 10, hpMult: 1.66 }] }, // 2
      { groups: [{ type: 'fast', count: 17, interval: 0.8, delay: 0, hpMult: 1.86 }, { type: 'infantry', count: 8, interval: 0.7, delay: 6, hpMult: 1.86 }] }, // 3
      { groups: [{ type: 'heli', count: 8, interval: 2.2, delay: 0, hpMult: 1.9 }, { type: 'infantry', count: 17, interval: 0.6, delay: 4, hpMult: 1.96 }] }, // 4
      { groups: [{ type: 'heavy', count: 7, interval: 3.2, delay: 0, hpMult: 2 }, { type: 'fast', count: 8, interval: 1, delay: 10, hpMult: 2 }] }, // 5
      { groups: [{ type: 'infantry', count: 27, interval: 0.5, delay: 0, hpMult: 2.16 }, { type: 'heli', count: 6, interval: 2.4, delay: 8, hpMult: 2.04 }, { type: 'heavy', count: 3, interval: 4, delay: 16, hpMult: 2.16 }] }, // 6
      { groups: [{ type: 'fast', count: 19, interval: 0.7, delay: 0, hpMult: 2.26 }, { type: 'heavy', count: 5, interval: 3.5, delay: 8, hpMult: 2.26 }] }, // 7
      { groups: [{ type: 'heli', count: 13, interval: 1.6, delay: 0, hpMult: 2.31 }, { type: 'heavy', count: 6, interval: 3.2, delay: 6, hpMult: 2.37 }, { type: 'infantry', count: 17, interval: 0.5, delay: 14, hpMult: 2.37 }] }, // 8
      { groups: [{ type: 'heavy', count: 11, interval: 2.6, delay: 0, hpMult: 2.48 }, { type: 'fast', count: 15, interval: 0.8, delay: 8, hpMult: 2.48 }, { type: 'heli', count: 8, interval: 2, delay: 18, hpMult: 2.42 }] }, // 9
      { groups: [{ type: 'boss', count: 1, interval: 1, delay: 0 }, { type: 'heavy', count: 6, interval: 4, delay: 4, hpMult: 2.59 }, { type: 'infantry', count: 21, interval: 0.5, delay: 10, hpMult: 2.59 }, { type: 'heli', count: 6, interval: 2.5, delay: 20, hpMult: 2.46 }, { type: 'fast', count: 6, interval: 1, delay: 30, hpMult: 2.59 }] }, // 10
    ],
  },
  {
    id: 'final',
    name: 'Финальное наступление',
    subtitle: 'Решающая битва',
    theme: 'scorched',
    startCredits: 500,
    path: [[-40, 190], [1090, 190], [1150, 250], [1150, 660], [1090, 720], [380, 720], [320, 660], [320, 500], [380, 440], [860, 440]],
    airPath: [[1000, 940], [960, 680], [700, 520], [860, 440]],
    slots: [[140, 110], [160, 270], [380, 300], [500, 310], [640, 310], [800, 290], [1010, 310], [1140, 120], [1240, 490], [1030, 600], [1220, 730], [960, 800], [800, 600], [690, 600], [580, 600], [520, 810], [250, 710], [430, 580], [240, 560]],
    decor: [
      { type: 'building', x: 279, y: 59, s: 0.82, r: 5.46 },
      { type: 'building', x: 76, y: 763, s: 0.85, r: 4.06 },
      { type: 'wreck', x: 1506, y: 259, s: 0.82, r: 4.24 },
      { type: 'wreck', x: 92, y: 505, s: 1.04, r: 0.21 },
      { type: 'wreck', x: 1330, y: 602, s: 0.95, r: 4.47 },
      { type: 'wreck', x: 1518, y: 765, s: 0.8, r: 0.81 },
      { type: 'wreck', x: 1341, y: 177, s: 0.86, r: 3.26 },
      { type: 'wreck', x: 1260, y: 665, s: 1.08, r: 6.24 },
      { type: 'wreck', x: 891, y: 833, s: 1.05, r: 1.08 },
      { type: 'crater', x: 199, y: 328, s: 1.05, r: 4.38 },
      { type: 'crater', x: 1413, y: 324, s: 1.03, r: 1.54 },
      { type: 'crater', x: 1387, y: 838, s: 0.88, r: 2.94 },
      { type: 'crater', x: 644, y: 41, s: 0.88, r: 5.78 },
      { type: 'crater', x: 449, y: 848, s: 1.12, r: 5.67 },
      { type: 'crater', x: 566, y: 776, s: 0.99, r: 5.93 },
      { type: 'crater', x: 1251, y: 114, s: 1.09, r: 1.05 },
      { type: 'crater', x: 483, y: 391, s: 1.05, r: 0.09 },
      { type: 'crater', x: 91, y: 850, s: 0.9, r: 5.11 },
      { type: 'crater', x: 1314, y: 232, s: 0.86, r: 2.03 },
      { type: 'rock', x: 1320, y: 293, s: 0.86, r: 0.2 },
      { type: 'rock', x: 476, y: 616, s: 0.91, r: 0.66 },
      { type: 'rock', x: 549, y: 377, s: 1.24, r: 4.57 },
      { type: 'rock', x: 56, y: 292, s: 1.19, r: 5.67 },
      { type: 'rock', x: 181, y: 784, s: 1.22, r: 0.44 },
      { type: 'tank_trap', x: 1349, y: 98, s: 0.92, r: 2.85 },
      { type: 'tank_trap', x: 881, y: 592, s: 0.83, r: 5.92 },
      { type: 'tank_trap', x: 818, y: 99, s: 0.83, r: 5.71 },
      { type: 'tank_trap', x: 1146, y: 799, s: 0.88, r: 1.62 },
      { type: 'tank_trap', x: 444, y: 70, s: 0.88, r: 2.41 },
      { type: 'tank_trap', x: 254, y: 342, s: 0.86, r: 5.55 },
      { type: 'tank_trap', x: 1402, y: 690, s: 0.87, r: 5.63 },
      { type: 'barrel', x: 105, y: 619, s: 1, r: 1.22 },
      { type: 'barrel', x: 1432, y: 743, s: 0.9, r: 2.01 },
      { type: 'barrel', x: 837, y: 528, s: 1.11, r: 1.61 },
    ],
    waves: [
      { groups: [{ type: 'infantry', count: 20, interval: 0.6, delay: 0, hpMult: 2.02 }, { type: 'fast', count: 8, interval: 1, delay: 8, hpMult: 2.02 }] }, // 1
      { groups: [{ type: 'heavy', count: 4, interval: 4, delay: 0, hpMult: 1.83 }, { type: 'infantry', count: 8, interval: 0.7, delay: 3, hpMult: 2 }, { type: 'heli', count: 3, interval: 3, delay: 8, hpMult: 1.95 }] }, // 2
      { groups: [{ type: 'fast', count: 18, interval: 0.7, delay: 0, hpMult: 2.16 }, { type: 'infantry', count: 12, interval: 0.6, delay: 6, hpMult: 2.16 }] }, // 3
      { groups: [{ type: 'heli', count: 8, interval: 2, delay: 0, hpMult: 2.15 }, { type: 'heavy', count: 4, interval: 4, delay: 8, hpMult: 2.27 }, { type: 'fast', count: 6, interval: 1, delay: 14, hpMult: 2.21 }] }, // 4
      { groups: [{ type: 'infantry', count: 16, interval: 0.6, delay: 0, hpMult: 2.32 }, { type: 'boss', count: 1, interval: 1, delay: 2, hpMult: 0.8 }, { type: 'heavy', count: 4, interval: 4, delay: 10, hpMult: 2.32 }] }, // 5
      { groups: [{ type: 'infantry', count: 30, interval: 0.45, delay: 0, hpMult: 2.43 }, { type: 'fast', count: 10, interval: 0.9, delay: 10, hpMult: 2.43 }] }, // 6
      { groups: [{ type: 'heavy', count: 10, interval: 2.6, delay: 0, hpMult: 2.54 }, { type: 'heli', count: 8, interval: 2, delay: 8, hpMult: 2.48 }] }, // 7
      { groups: [{ type: 'fast', count: 20, interval: 0.6, delay: 0, hpMult: 2.65 }, { type: 'heli', count: 10, interval: 1.6, delay: 6, hpMult: 2.59 }, { type: 'heavy', count: 6, interval: 3, delay: 14, hpMult: 2.65 }] }, // 8
      { groups: [{ type: 'heavy', count: 12, interval: 2.4, delay: 0, hpMult: 2.77 }, { type: 'infantry', count: 20, interval: 0.5, delay: 4, hpMult: 2.77 }, { type: 'heli', count: 8, interval: 1.8, delay: 16, hpMult: 2.7 }] }, // 9
      { groups: [{ type: 'boss', count: 2, interval: 12, delay: 0, hpMult: 1.1 }, { type: 'heavy', count: 8, interval: 3, delay: 4, hpMult: 2.96 }, { type: 'heli', count: 10, interval: 1.8, delay: 10, hpMult: 2.82 }, { type: 'fast', count: 12, interval: 0.8, delay: 22, hpMult: 2.96 }] }, // 10
    ],
  },
];
