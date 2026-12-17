/**
 * Username lists (PDF section 13.2). Plain ASCII only.
 * Famous names are used only as playful nicknames with a number. Keep these lists easy to change
 * (they can move to remote config later) so a name can be removed quickly if asked.
 */
export const FOOTBALL: readonly string[] = [
  'Ronaldo', 'Messi', 'Neymar', 'Suarez', 'Mbappe', 'Haaland', 'Salah', 'Modric', 'Benzema', 'Lewandowski',
  'Kane', 'DeBruyne', 'Vinicius', 'Bellingham', 'Yamal', 'Pedri', 'Griezmann', 'Son', 'Pele', 'Maradona',
  'Zidane', 'Ronaldinho', 'Beckham', 'Kaka', 'Iniesta', 'Xavi', 'Pirlo', 'Henry', 'Rooney', 'Ibrahimovic',
  'Buffon', 'Casillas', 'Ramos', 'Maldini', 'Puyol', 'Drogba', 'Totti', 'Cruyff', 'Eusebio', 'Figo',
];

/** Shirt numbers fans know; used half of the time for these players. */
export const FAMOUS_NUMBERS: Readonly<Record<string, number>> = {
  Ronaldo: 7, Messi: 10, Neymar: 11, Suarez: 9, Mbappe: 7, Haaland: 9, Salah: 11, Modric: 10, Benzema: 9,
  Lewandowski: 9, Kane: 9, DeBruyne: 17, Vinicius: 7, Bellingham: 5, Yamal: 19, Pedri: 8, Griezmann: 7, Son: 7,
  Pele: 10, Maradona: 10, Zidane: 5, Ronaldinho: 10, Beckham: 7, Kaka: 22, Iniesta: 8, Xavi: 6, Pirlo: 21,
  Henry: 14, Rooney: 10, Ibrahimovic: 10, Buffon: 1, Casillas: 1, Ramos: 4, Maldini: 3, Puyol: 5, Drogba: 11,
  Totti: 10, Cruyff: 14, Eusebio: 10, Figo: 7,
};

export const ANIME: readonly string[] = [
  'Naruto', 'Sasuke', 'Kakashi', 'Itachi', 'Hinata', 'Goku', 'Vegeta', 'Gohan', 'Luffy', 'Zoro', 'Sanji', 'Nami',
  'Ichigo', 'Eren', 'Mikasa', 'Levi', 'Tanjiro', 'Nezuko', 'Zenitsu', 'Gojo', 'Itadori', 'Deku', 'Bakugo',
  'Todoroki', 'Light', 'Saitama', 'Killua', 'Gon', 'Edward', 'Asta', 'Anya', 'Frieren', 'Denji', 'Spike', 'Rem',
  'Kirito',
];

export const ADJECTIVES: readonly string[] = [
  'Swift', 'Brave', 'Happy', 'Lucky', 'Calm', 'Mighty', 'Sunny', 'Bold', 'Clever', 'Gentle', 'Quick', 'Wild',
  'Jolly', 'Steady', 'Cosmic', 'Golden',
];

export const ANIMALS: readonly string[] = [
  'Tiger', 'Falcon', 'Panda', 'Wolf', 'Fox', 'Eagle', 'Dolphin', 'Lion', 'Otter', 'Koala', 'Hawk', 'Bear',
  'Cheetah', 'Owl', 'Rabbit', 'Turtle',
];
