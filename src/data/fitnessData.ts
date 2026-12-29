// 健身資料庫與推薦邏輯 — 由 calomei-fitness-prototype/index.html 移植。
// 35 個新手友善動作（MoveKit 3D 示範動畫預覽），全部離線文字＋廣東話設定教學。
// 熱量估算共用 src/data/exercises.ts 嘅 kcalForMet / allowanceKcalFor。

import { allowanceKcalFor, kcalForMet } from './exercises'

export const FITNESS_STORAGE_KEY = 'calomei_fitness_v1'
export const MEDIA_CDN_BASE = 'https://previews.movekit.com/exercises/'
export const MET_STRENGTH = 5.0
export const MET_MOBILITY = 2.8

export type BodyPartId =
  | 'chest'
  | 'back'
  | 'legs'
  | 'glutes'
  | 'shoulders'
  | 'arms'
  | 'core'

export type EquipmentType = 'machine' | 'cable' | 'dumbbell' | 'bodyweight'
export type SplitId = 'ppl' | 'bodypart' | 'beginner'
export type FitnessMode = 'machine' | 'free'

export interface BodyPartDef {
  id: BodyPartId
  name: string
  en: string
  view: 'front' | 'back'
  recoveryHours: number
  short: string
}

export interface FitnessExercise {
  id: string
  bodyPart: BodyPartId
  name: string
  en: string
  equipment: EquipmentType
  equipmentLabel: string
  slug: string
  muscles: string
  sets: number
  reps: number
  restSec: number
  weightKg: number
  timedSec: number | null
  weightHint: string
  setupShort: string
  setup: string[]
  steps: string[]
  breath: string
  pitfall: string
}

export interface SplitDay {
  key: string
  title: string
  label: string
  parts: Array<BodyPartId | 'rest'>
  isRest?: boolean
  machineIds: string[]
  freeIds: string[]
}

export interface SplitDef {
  id: SplitId
  short: string
  name: string
  desc: string
  days: SplitDay[]
}

export interface WorkoutRecord {
  id: string
  date: string
  title: string
  splitId: SplitId
  dayKey: string
  bodyParts: BodyPartId[]
  durationMin: number
  setsDone: number
  kcal: number
  exerciseNames: string[]
}

export interface FitnessState {
  splitId: SplitId
  mode: FitnessMode
  soundOn: boolean
  monthlyGoal: number
  history: WorkoutRecord[]
}

export interface FitnessRecommendation {
  split: SplitDef
  day: SplitDay
  exercises: FitnessExercise[]
  estMin: number
  estKcal: number
  allowanceKcal: number
  reasons: string[]
  trainedToday: boolean
}

export const BODY_PARTS: BodyPartDef[] = [
  { id: "chest", name: "胸部", en: "Chest", view: "front", recoveryHours: 48, short: "胸" },
  { id: "back", name: "背部", en: "Back", view: "back", recoveryHours: 48, short: "背" },
  { id: "legs", name: "腿部", en: "Legs", view: "front", recoveryHours: 72, short: "腿" },
  { id: "glutes", name: "臀部", en: "Gluteus", view: "back", recoveryHours: 48, short: "臀" },
  { id: "shoulders", name: "肩膊", en: "Deltoids", view: "front", recoveryHours: 48, short: "肩" },
  { id: "arms", name: "手臂", en: "Arms", view: "front", recoveryHours: 36, short: "手" },
  { id: "core", name: "核心", en: "Core / Abs", view: "front", recoveryHours: 24, short: "腹" }
]

export const BODY_PART_MAP: Record<BodyPartId, BodyPartDef> = Object.fromEntries(
  BODY_PARTS.map((p) => [p.id, p]),
) as Record<BodyPartId, BodyPartDef>

export const FITNESS_EXERCISES: FitnessExercise[] = [
  // ---- CHEST (5) ----
  {
    id: "ch-chest-press",
    bodyPart: "chest",
    name: "坐姿推胸機",
    en: "Lever Chest Press",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-chest-press",
    muscles: "胸大肌・前三角肌・三頭肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 20, timedSec: null,
    weightHint: "新手建議由 15 至 25 kg 開始",
    setupShort: "調凳高令把手與胸線平齊，肩胛骨貼實椅背",
    setup: [
      "調校座椅高度：坐低後雙手握把手，把手應喺你胸部中間（乳頭連線）位置。",
      "確認背部同後腦貼實椅背，雙腳平踏地面或腳踏。",
      "插好配重插銷，建議由 15 至 25 kg 開始試做 2 下搵感覺。",
      "如部機有腳踏啟動桿，先踩腳踏推起把手，雙手握穩先放腳。"
    ],
    steps: [
      "沉肩、收緊肩胛骨並輕微挺胸，手腕保持中立唔好向後拗。",
      "呼氣向前推直雙手，但手肘留少少微曲（唔好完全鎖死）。",
      "頂峰停頓半秒，感受胸部擠壓。",
      "吸氣慢慢用 2 秒還原，直至胸部有微拉伸感，保持配重片唔好撞地。"
    ],
    breath: "推出呼氣 · 還原吸氣",
    pitfall: "推嘅時候唔好縮膊頭或者成個人離背往前傾，咁會令肩膊代償。"
  },
  {
    id: "ch-pec-deck",
    bodyPart: "chest",
    name: "蝴蝶機夾胸",
    en: "Pec Deck / Lever Seated Fly",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-pec-fly",
    muscles: "胸大肌中縫・前三角肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 20 kg 開始",
    setupShort: "手把與胸平齊，臂桿唔好拉到太後傷肩",
    setup: [
      "調校座椅高度，令握把或者前臂墊位置同你胸部中間齊平。",
      "檢查頂部角度插銷：較喺令手臂打開略過身體兩側即可，唔好拉太後。",
      "插好較輕配重（10 至 20 kg），夾胸係孤立動作，重點係胸肌發力而唔係衝重量。"
    ],
    steps: [
      "背脊貼實椅背，挺胸沉肩，手肘保持微曲並固定角度。",
      "呼氣，想像用兩邊手肘去「攬住一棵大樹」，向中間夾埋。",
      "雙手接近相觸時用力夾實胸肌停頓 1 秒。",
      "吸氣緩慢打開還原，感覺胸肌被拉開，唔好俾配重直接掉返去。"
    ],
    breath: "夾埋呼氣 · 打開吸氣",
    pitfall: "避免將手肘打得太直或者用手掌死力拗，發力點應該喺胸肌帶動上臂。"
  },
  {
    id: "ch-incline-press",
    bodyPart: "chest",
    name: "上斜推胸機",
    en: "Lever Incline Chest Press",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "incline-machine-chest-press",
    muscles: "上胸肌・前三角肌・三頭肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 15 至 20 kg 開始",
    setupShort: "坐凳略低少少，推嘅路徑自然指向鎖骨上方",
    setup: [
      "上斜推胸機角度較高，坐凳可調到把手對準你鎖骨下方（上胸位置）。",
      "肩胛骨收緊並貼實斜背墊，腰部保持自然微弧。",
      "新手由 15 至 20 kg 試起，感受上胸發力先再慢慢加重。"
    ],
    steps: [
      "雙手握穩把手，前臂方向同推動軌道一致，手腕打直。",
      "呼氣順住斜上方向推出，手肘留微曲唔鎖死。",
      "停頓半秒後，吸氣控制住慢慢放低至把手略近上胸。",
      "全程保持肩膀下沉，避免聳肩。"
    ],
    breath: "上推呼氣 · 落返吸氣",
    pitfall: "如果覺得成個動作淨係膊頭前面痠，通常係凳太低或者手肘張得太開。"
  },
  {
    id: "ch-db-bench",
    bodyPart: "chest",
    name: "啞鈴平板臥推",
    en: "Dumbbell Bench Press",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-bench-press",
    muscles: "胸大肌・三頭肌・穩定肌群",
    sets: 3, reps: 10, restSec: 75, weightKg: 8, timedSec: null,
    weightHint: "每邊由 6 至 10 kg 啞鈴開始",
    setupShort: "搵張平板凳（Flat Bench），先坐低將啞鈴放喺大髀",
    setup: [
      "將可調式健身凳放平，並確認卡槽已經完全鎖實。",
      "雙手各拎一對 6 至 10 kg 啞鈴，坐喺凳邊放喺大髀上。",
      "順住向後躺低同時用大髀輕輕推起啞鈴至胸口上方就位。"
    ],
    steps: [
      "雙腳踏實地面，收緊核心同肩胛骨，手肘同身體大約呈 45 度角。",
      "呼氣將啞鈴垂直向上推至胸上方（唔使大力撞埋一齊）。",
      "吸氣慢慢放低至啞鈴與胸部兩側齊平，感受胸肌拉伸。",
      "做完將啞鈴帶返大髀上面，藉助重量安全坐起身。"
    ],
    breath: "上推呼氣 · 放低吸氣",
    pitfall: "手肘唔好打開到 90 度變「T 字」，咁會好易令膊頭前側受傷。"
  },
  {
    id: "ch-pushup",
    bodyPart: "chest",
    name: "標準掌上壓",
    en: "Push-up",
    equipment: "bodyweight",
    equipmentLabel: "徒手",
    slug: "push-up",
    muscles: "胸大肌・三頭肌・核心",
    sets: 3, reps: 10, restSec: 60, weightKg: 0, timedSec: null,
    weightHint: "做唔到標準版可以先雙膝跪地",
    setupShort: "搵塊瑜伽墊或空地，雙手闊過肩少少",
    setup: [
      "鋪好訓練墊，雙手置於胸口正下方並略闊過膊頭。",
      "腳尖撐地（新手可先雙膝跪墊做跪姿掌上壓）。",
      "收緊肚腩同臀部，令頭、背、臀、腳成一直線。"
    ],
    steps: [
      "吸氣屈肘將身體整體放低，直至胸口離地面約一個拳頭距離。",
      "手肘保持向後斜約 45 度，唔好向外撇。",
      "呼氣用胸同手臂推起成個人返到起始位置，同時保持腰部唔塌。"
    ],
    breath: "落低吸氣 · 推起呼氣",
    pitfall: "最常見錯誤係「塌腰」或「隻手推完個臀先起」，全程要夾實肚臍同屁股。"
  },

  // ---- BACK (5) ----
  {
    id: "bk-lat-pulldown",
    bodyPart: "back",
    name: "高位下拉機",
    en: "Lat Pulldown",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "lat-pulldown",
    muscles: "背闊肌・大圓肌・二頭肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 25, timedSec: null,
    weightHint: "新手建議由 20 至 30 kg 開始",
    setupShort: "調壓腿海綿墊緊貼大髀，雙手闊過肩握長桿",
    setup: [
      "先調校壓腿海綿墊高度，坐低時海綿剛好緊貼壓住大髀上面，拉起時個人唔會浮起。",
      "確認頂部已扣好長曲桿（Lat Bar），插好 20 至 30 kg 配重。",
      "企起身雙手闊過肩握桿，再穩陣坐入座位並卡住大髀。"
    ],
    steps: [
      "上身挺胸並極輕微後傾約 10 至 15 度，望向前上方。",
      "呼氣，先「沉肩」再用手肘向下拉，將長桿拉至鎖骨／上胸位置。",
      "底部停頓半秒，想像夾住背部兩側。",
      "吸氣慢慢向上放還原至雙臂伸直，保持控制唔好被配重扯上去。"
    ],
    breath: "下拉呼氣 · 放上吸氣",
    pitfall: "千祈唔好拉到頸後（易傷肩頸），亦唔好用個身成個人向後甩嚟借力。"
  },
  {
    id: "bk-cable-row",
    bodyPart: "back",
    name: "坐姿繩索划船",
    en: "Cable Seated Row",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "machine-seated-cable-row",
    muscles: "中背肌・菱形肌・背闊肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 25, timedSec: null,
    weightHint: "新手建議由 20 至 30 kg 開始",
    setupShort: "雙腳踩穩踏板膝微曲，用 V 型窄握把手",
    setup: [
      "確認繩索末端扣好 V 型雙握把手（Narrow Grip Handle）。",
      "插好 20 至 30 kg 配重，坐低後雙腳踩穩前方金屬踏板。",
      "膝蓋保持微曲，背脊挺直垂直地面，身體唔好太前傾或後仰。"
    ],
    steps: [
      "雙手握緊把手，沉肩收腹，起始時手臂伸直讓肩胛骨微向前展開。",
      "呼氣用手肘貼住身體兩側向後拉，把把手拉向肚臍位置。",
      "拉到位時用力夾實中背肩胛骨停頓 1 秒。",
      "吸氣慢慢伸直雙手還原，全程保持腰背挺直。"
    ],
    breath: "後拉呼氣 · 前放吸氣",
    pitfall: "唔好用腰做「前後搖搖板」，拉嘅時候上身應該穩如泰山。"
  },
  {
    id: "bk-assisted-pullup",
    bodyPart: "back",
    name: "輔助引體上升機",
    en: "Assisted Pull-up Machine",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-assisted-pull-up",
    muscles: "背闊肌・上背・二頭肌",
    sets: 3, reps: 8, restSec: 75, weightKg: 35, timedSec: null,
    weightHint: "注意：插越重＝幫你托得越多，新手可設體重 50%",
    setupShort: "插越重越輕鬆！放低膝墊，雙膝跪穩慢慢上落",
    setup: [
      "呢部機同普通器械相反：配重插得越大，佢幫你托起嘅力就越大！新手建議設自己體重嘅一半（約 30 至 40 kg）。",
      "確認輔助跪墊已經拉出並卡好，慢慢踏上側邊腳階，握好頂部把手。",
      "逐隻腳將膝蓋放上跪墊，雙臂慢慢伸直開始動作。"
    ],
    steps: [
      "收緊核心，先沉低肩胛骨，望向前方唔好拗高條頸。",
      "呼氣用手肘向下發力將身體拉起，直至下巴接近或過橫桿。",
      "停頓半秒感受背部收緊，吸氣慢慢用 2 至 3 秒放返低。",
      "完成後先一隻腳踩返實腳階再落機，避免跪墊彈起。"
    ],
    breath: "拉起呼氣 · 放低吸氣",
    pitfall: "做完千祈唔好雙腳一齊突然放開跪墊，配重會令塊墊高速彈上頂！"
  },
  {
    id: "bk-high-row",
    bodyPart: "back",
    name: "坐姿高位划船機",
    en: "Lever High Row",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "hammer-strength-high-row",
    muscles: "上背肌・斜方肌中下・背闊肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 20, timedSec: null,
    weightHint: "掛片式先每邊加 10 kg；插銷式設 20 kg",
    setupShort: "調胸墊貼穩心口，調凳高令手肘自然斜下向後拉",
    setup: [
      "調校座椅高度，令胸口能舒服頂住前方胸墊，雙手剛好輕鬆握到上方把手。",
      "如果是插銷機由 20 kg 開始；如果是掛片機，每邊掛一塊 5 至 10 kg 試力。",
      "確認胸口緊貼胸墊，減少下背壓力。"
    ],
    steps: [
      "雙臂伸直抓住把手，感覺上背輕微拉開。",
      "呼氣將把手沿弧線向後下方拉向肋骨兩側，肩胛骨用力向中間夾。",
      "頂峰停頓 1 秒，再吸氣慢慢控制住還原。"
    ],
    breath: "後拉呼氣 · 還原吸氣",
    pitfall: "唔好用頸同膊頭頂部聳起去拉，時刻保持耳仔遠離膊頭。"
  },
  {
    id: "bk-t-row",
    bodyPart: "back",
    name: "俯身 T-Bar 划船機",
    en: "Chest-Supported T-Row Bar",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "chest-supported-t-bar-row",
    muscles: "中背肌・背闊肌・後三角肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "掛片式，新手先加 10 至 15 kg 試力（唔計條桿本身重量）",
    setupShort: "胸口貼實斜墊，雙腳踩穩踏板，握實兩邊把手",
    setup: [
      "先喺前方條桿加片，新手由 10 至 15 kg 開始，兩邊鎖扣扣實。",
      "企上踏板，俯身將胸口貼實斜墊，雙腳踩穩，膝蓋微曲。",
      "雙手握實兩邊把手（窄握練中背，闊握練上背同後束），手臂自然伸直。"
    ],
    steps: [
      "沉肩收腹，胸口全程貼實斜墊，唔好離墊借力。",
      "呼氣用手肘貼住身體兩側向後拉，將把手拉向肚臍／下肋骨位置。",
      "頂峰停頓 1 秒夾實中背肩胛骨，吸氣慢慢伸直雙手還原。",
      "放低嗰陣保持控制，唔好俾鐵片直接撞落底。"
    ],
    breath: "後拉呼氣 · 還原吸氣",
    pitfall: "胸口離開斜墊用腰甩係最常見錯誤；重量太重會變成聳肩拉，寧願輕啲夾實背。"
  },
  {
    id: "bk-back-ext",
    bodyPart: "back",
    name: "下背伸展機",
    en: "Lever Back Extension",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-back-extension",
    muscles: "豎脊肌（下背）・臀大肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 20, timedSec: null,
    weightHint: "下背肌群較易攰，新手建議 15 至 25 kg",
    setupShort: "背墊貼住中上背，腳踩穩踏板，唔好過度後仰",
    setup: [
      "坐低後雙腳踩穩前方踏板，將腰部貼緊座位後方弧度。",
      "調整背後滾墊位置，令滾墊剛好靠喺中上背（肩胛骨附近）。",
      "雙手輕抓側邊手柄或交叉放喺胸前，選 15 至 25 kg 輕重量。"
    ],
    steps: [
      "起始上身略微向前傾，保持背部平直唔好寒背。",
      "呼氣用下背力量平滑向後壓，直至身體成大約直線（約 180 度）。",
      "停頓半秒，吸氣慢慢受控返回向前微傾位置。"
    ],
    breath: "後壓呼氣 · 前回吸氣",
    pitfall: "千祈唔好向後拗到腰椎過度反弓，亦唔好突然加速猛頂。"
  },

  // ---- LEGS (5) ----
  {
    id: "lg-leg-press",
    bodyPart: "legs",
    name: "45 度倒蹬腿推機",
    en: "45° Sled Leg Press",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-leg-press",
    muscles: "股四頭肌・臀大肌・腿後肌",
    sets: 3, reps: 12, restSec: 90, weightKg: 40, timedSec: null,
    weightHint: "新手每邊先放 10 至 20 kg 鐵片試力",
    setupShort: "臀部貼死凳底，推起後轉開安全鎖，膝蓋永遠唔鎖死",
    setup: [
      "先坐入斜凳，確認腰同尾龍骨完全貼死座椅同背墊。",
      "雙腳放喺踏板中間位置，闊度與肩同寬，腳尖極輕微外撇。",
      "新手每邊加 10 至 20 kg 鐵片（空機本身已經有一定重量）。",
      "用雙腳略推起踏板後，將兩側安全鎖把手向外轉開，雙手扶穩側邊握把。"
    ],
    steps: [
      "吸氣慢慢屈膝放低踏板，直至膝蓋大約呈 90 度（留意屁股唔可以離開椅墊）。",
      "呼氣用成隻腳掌（特別係腳踭發力）將踏板穩穩推上。",
      "推到頂部時記住「膝蓋微曲」，千祈唔好完全打直鎖死！",
      "做完最後一下推高，將兩側安全鎖轉返入去卡實先放腳。"
    ],
    breath: "落低吸氣 · 推上呼氣",
    pitfall: "膝蓋鎖死係腿推機最危險錯誤；另外放太低令屁股捲起會傷下背。"
  },
  {
    id: "lg-leg-ext",
    bodyPart: "legs",
    name: "坐姿腿屈伸機",
    en: "Lever Leg Extension",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-leg-extension",
    muscles: "股四頭肌（大髀前側）",
    sets: 3, reps: 12, restSec: 60, weightKg: 20, timedSec: null,
    weightHint: "新手建議由 15 至 25 kg 開始",
    setupShort: "令膝蓋側面正對轉軸圓點，滾墊放喺腳腕對上",
    setup: [
      "調校椅背前後距離：坐實後，膝蓋關節側面應該正正對準機器旁邊個圓形轉軸（Axis）。",
      "調校腳前滾墊：滚墊位置應喺腳踝對上（小腿底部），唔好頂住腳背或小腿中間。",
      "調好起始角度，插 15 至 25 kg 配重，雙手握實兩側扶手將臀部釘穩。"
    ],
    steps: [
      "吸氣準備，腳尖輕微向上勾起。",
      "呼氣用大髀前側發力將小腿向上伸直，頂峰收緊停頓 1 秒。",
      "吸氣慢慢用 2 秒放返落去，配重唔好撞到底。"
    ],
    breath: "踢起呼氣 · 放低吸氣",
    pitfall: "如果膝蓋痛，通常係椅背太前或太後，冇對準轉軸中心點。"
  },
  {
    id: "lg-leg-curl",
    bodyPart: "legs",
    name: "坐姿腿後勾機",
    en: "Lever Seated Leg Curl",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "seated-leg-curl",
    muscles: "膕繩肌（大髀後側）",
    sets: 3, reps: 12, restSec: 60, weightKg: 20, timedSec: null,
    weightHint: "新手建議由 15 至 25 kg 開始",
    setupShort: "膝蓋對準轉軸，下滾墊放跟腱上，上護墊壓穩大髀",
    setup: [
      "調椅背令膝蓋正對機器側面轉軸中心，後背貼實。",
      "將下方活動滾墊調至腳踭對上（阿基里斯腱位置）。",
      "坐穩後將上方壓腿護墊放落嚟，壓實大髀靠近膝頭對上，防止下肢浮起。"
    ],
    steps: [
      "雙手握緊扶手，收緊肚腩。",
      "呼氣用大髀後側發力，將雙腳向後下方勾盡，停頓半秒擠壓。",
      "吸氣緩慢控制返到雙腿近乎伸直嘅位置。"
    ],
    breath: "勾落呼氣 · 放上吸氣",
    pitfall: "避免用腳掌用力反勾小腿抽筋，要專注感受大髀後面發力。"
  },
  {
    id: "lg-goblet-squat",
    bodyPart: "legs",
    name: "啞鈴高腳杯深蹲",
    en: "Dumbbell Goblet Squat",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-goblet-squat",
    muscles: "股四頭肌・臀大肌・核心",
    sets: 3, reps: 10, restSec: 75, weightKg: 10, timedSec: null,
    weightHint: "雙手捧一個 8 至 12 kg 啞鈴開始",
    setupShort: "雙手托住啞鈴頂端貼胸口，企闊過肩少少",
    setup: [
      "揀一個 8 至 12 kg 啞鈴，雙手掌心向上似捧住高腳杯咁托住啞鈴上端，貼近胸前。",
      "雙腳站距略闊過肩，腳尖自然向外微開約 15 至 30 度。"
    ],
    steps: [
      "吸氣，背脊挺直，屁股向後向下坐，膝蓋順住腳尖方向打開。",
      "蹲到大髀至少平行地面（或者你活動度舒服嘅最低點），保持成隻腳掌貼地。",
      "呼氣用成隻腳掌撐地企返起身，頂峰自然收緊臀部。"
    ],
    breath: "蹲落吸氣 · 企起呼氣",
    pitfall: "蹲嘅時候唔好令膝蓋向內夾（內扣），同埋唔好成個人向前趴。"
  },
  {
    id: "lg-calf-raise",
    bodyPart: "legs",
    name: "坐姿提踵機",
    en: "Lever Seated Calf Raise",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "calf-raise-seated",
    muscles: "比目魚肌・小腿後側",
    sets: 3, reps: 15, restSec: 45, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 20 kg 開始",
    setupShort: "護墊壓住膝蓋上方，前腳掌踩踏板邊緣",
    setup: [
      "調校壓膝護墊高度，令墊面穩固壓住你大髀末端（近膝蓋上，唔好直接壓喺膝蓋骨正中）。",
      "將前腳掌（腳趾球位置）踏喺踏板邊緣，腳踭懸空。",
      "微踮起腳踭，輕推開前方安全擋桿就可以開始。"
    ],
    steps: [
      "吸氣慢慢將腳踭放低，感受到小腿底部有明顯拉伸並停 1 秒。",
      "呼氣盡量用力踮高腳尖去到最高點，停頓 1 秒擠壓小腿。",
      "完成後踮高推返安全擋桿鎖好先離腳。"
    ],
    breath: "踮起呼氣 · 放低吸氣",
    pitfall: "唔好用彈跳方式快上快落，慢放＋頂峰停頓先真正練到小腿。"
  },

  // ---- GLUTES (5) ----
  {
    id: "gl-abduction",
    bodyPart: "glutes",
    name: "坐姿髖外展機（開合機）",
    en: "Lever Seated Hip Abduction",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-hip-abduction",
    muscles: "臀中肌・臀小肌（臀部兩側）",
    sets: 3, reps: 15, restSec: 60, weightKg: 25, timedSec: null,
    weightHint: "新手建議由 20 至 30 kg 開始",
    setupShort: "護墊朝外貼膝外側，拉起側桿調窄起始合腳位",
    setup: [
      "睇清楚護墊係「朝外」頂住膝蓋外側（朝內係內收練大髀內側）。",
      "拉起下方角度調節桿，令雙腿起始處於合埋位置先坐入。",
      "插好 20 至 30 kg 配重。背脊貼實椅背，或者雙手扶前柄上身微前傾增加臀感。"
    ],
    steps: [
      "呼氣，專注用屁股兩側發力將雙膝盡量向外推開。",
      "去到最闊位置停頓 1 秒，感受臀側酸脹。",
      "吸氣慢慢合返埋，但保留少少張力唔好完全撞埋一起。"
    ],
    breath: "打開呼氣 · 合埋吸氣",
    pitfall: "避免用腳掌亂踢或者成個人喺凳度彈嚟彈去借力。"
  },
  {
    id: "gl-cable-kickback",
    bodyPart: "glutes",
    name: "龍門架繩索後踢臀",
    en: "Cable Standing Hip Extension",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "cable-kickback",
    muscles: "臀大肌・腿後肌",
    sets: 3, reps: 12, restSec: 45, weightKg: 10, timedSec: null,
    weightHint: "每邊 12 下，新手由 5 至 10 kg 開始",
    setupShort: "滑輪降到最低格，腳腕綁 Ankle Strap 扣好",
    setup: [
      "將龍門架（Cable Machine）嘅滑輪拉到最底一格。",
      "拆走原本把手，扣上腳踝綁帶（Ankle Strap），牢牢綁實一隻腳腕。",
      "面對機器企後一步，雙手扶穩鐵架保持骨盆穩定，重量由 5 至 10 kg 起。"
    ],
    steps: [
      "支撐腳膝蓋微曲，收緊核心保持條腰平直唔好塌。",
      "呼氣用臀部發力將綁住嗰隻腳緩慢向後上方踢出，感受屁股最頂點收緊。",
      "頂峰停頓 1 秒，吸氣慢慢收返腳，做完一邊換另一邊腳。"
    ],
    breath: "後踢呼氣 · 收回吸氣",
    pitfall: "千祈唔好踢太高搞到扭腰或者用下背彎曲借力，角度唔使大但臀要夾實。"
  },
  {
    id: "gl-db-rdl",
    bodyPart: "glutes",
    name: "啞鈴羅馬尼亞硬拉",
    en: "Dumbbell Romanian Deadlift",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-stiff-leg-deadlift",
    muscles: "臀大肌・膕繩肌・下背穩定",
    sets: 3, reps: 10, restSec: 75, weightKg: 10, timedSec: null,
    weightHint: "每邊由 8 至 12 kg 啞鈴開始",
    setupShort: "企與髖同寬，啞鈴貼住大髀前側滑落，背部鎖直",
    setup: [
      "雙手各持一個 8 至 12 kg 啞鈴，放喺大髀正前方。",
      "雙腳與臀部（髖關節）同寬，腳尖向前，膝蓋保持微曲唔鎖死。"
    ],
    steps: [
      "先沉肩鎖直成條背脊，收緊肚腩。",
      "吸氣，好似想用屁股「頂開身後面道門」咁將臀部向後推，啞鈴貼住大髀滑到膝下／小腿中段。",
      "感覺到大髀後側同臀部有強烈拉伸感時停止。",
      "呼氣用屁股向前夾返起企直，啞鈴貼身返到起始位。"
    ],
    breath: "向後推吸氣 · 夾臀企起呼氣",
    pitfall: "千祈唔好彎腰變「蝦米背」，一旦條背開始圓就代表已經落得太低。"
  },
  {
    id: "gl-bridge",
    bodyPart: "glutes",
    name: "地板臀橋",
    en: "Floor Glute Bridge",
    equipment: "bodyweight",
    equipmentLabel: "徒手",
    slug: "glute-bridge",
    muscles: "臀大肌・腿後肌・核心",
    sets: 3, reps: 15, restSec: 45, weightKg: 0, timedSec: null,
    weightHint: "新手熱身或家用練臀必做，進階可喺髖上放啞鈴",
    setupShort: "平躺瑜伽墊，腳踭靠近屁股約一個手掌半距離",
    setup: [
      "平躺喺墊上面，雙膝屈曲，腳掌平踏地面與肩同寬。",
      "調整腳踭距離，等起身頂起時小腿大致垂直地面。",
      "雙手平放身體兩側輔助穩定。"
    ],
    steps: [
      "收緊核心，壓實腰椎貼墊。",
      "呼氣用腳踭踩地，將屁股用力頂高至肩、髖、膝成一直線。",
      "頂峰用力夾實屁股停頓 2 秒。",
      "吸氣慢慢放返低至屁股輕觸墊面再做下一下。"
    ],
    breath: "頂起呼氣 · 放低吸氣",
    pitfall: "頂得太高唔會更練臀，反而會令下背反弓痠痛，成一直線就啱晒。"
  },
  {
    id: "gl-db-lunge",
    bodyPart: "glutes",
    name: "啞鈴弓箭步蹲",
    en: "Dumbbell Lunge",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-alternating-forward-lunge",
    muscles: "臀大肌・股四頭肌・平衡穩定",
    sets: 3, reps: 10, restSec: 75, weightKg: 6, timedSec: null,
    weightHint: "每邊腳 10 下，新手每手 4 至 8 kg",
    setupShort: "先唔用太重，確保跨步時左右腳唔好企成一條直線",
    setup: [
      "雙手自然垂低各拎一隻 4 至 8 kg 啞鈴，搵條直路或者空曠位企好。",
      "雙腳保持與髖同寬（似企喺火車路軌上，而唔係踩鋼線）。"
    ],
    steps: [
      "向前跨出一大步，吸氣同時垂直向下蹲。",
      "直至前腳同後腳膝頭大約都呈 90 度，後膝離地少少（唔好大力撞地）。",
      "呼氣用前腳腳踭發力推返起身企齊，換另一隻腳重複。"
    ],
    breath: "蹲落吸氣 · 推起呼氣",
    pitfall: "上身可以極輕微前傾加重臀感，但千祈唔好駝背或者前膝向內拗。"
  },

  // ---- SHOULDERS (5) ----
  {
    id: "sh-machine-press",
    bodyPart: "shoulders",
    name: "坐姿推肩機",
    en: "Lever Shoulder Press",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "selectorized-overhead-press-machine",
    muscles: "前三角肌・中三角肌・三頭肌",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 20 kg 開始",
    setupShort: "調凳高令握把大約同耳仔或者下巴齊平",
    setup: [
      "調校座椅高度，坐低後雙手握把手，把手高度應約喺下巴至耳仔之間。",
      "貼實椅背，收緊核心防止推起時過度挺腰。",
      "插好 10 至 20 kg 輕重量試做，肩關節較脆弱唔好一開始衝大重量。"
    ],
    steps: [
      "雙手握實，手腕打直垂直地面，前臂垂直指向天花板。",
      "呼氣順住軌道向上推，頂端留微曲唔好完全鎖死手肘。",
      "吸氣控制住慢慢放低至耳仔兩側高度即可。"
    ],
    breath: "上推呼氣 · 落低吸氣",
    pitfall: "放得太低（過低過膊頭）易壓到肩袖肌群；推唔上亦唔好死頂拗腰。"
  },
  {
    id: "sh-machine-lat",
    bodyPart: "shoulders",
    name: "坐姿側平舉機",
    en: "Lever Lateral Raise",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-seated-lateral-raise",
    muscles: "中三角肌（膊頭橫闊）",
    sets: 3, reps: 15, restSec: 60, weightKg: 10, timedSec: null,
    weightHint: "側平舉非常吃力，新手由 5 至 12.5 kg 開始",
    setupShort: "令膊頭頂端正對機器轉軸，上臂貼實側墊",
    setup: [
      "調座椅高度，令你肩關節正正對齊機器側面旋轉軸。",
      "將上臂（靠近手肘外側）緊貼兩邊嘅軟墊，前臂輕扶手把。",
      "選擇最輕檔位或 5 至 12.5 kg，呢個動作唔靠死力。"
    ],
    steps: [
      "沉肩，耳仔遠離膊頭，保持胸口微挺。",
      "呼氣用中三角肌帶動兩邊手肘向外打開抬平（大約與肩同高）。",
      "頂峰停頓半秒，吸氣慢慢放返低，唔好掉重。"
    ],
    breath: "舉高呼氣 · 放低吸氣",
    pitfall: "一旦聳起斜方肌（縮頸）就代表太重，即刻減一格插銷會練得靚得多。"
  },
  {
    id: "sh-reverse-fly",
    bodyPart: "shoulders",
    name: "蝴蝶機反向飛鳥",
    en: "Lever Seated Reverse Fly",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "reverse-pec-deck",
    muscles: "後三角肌・上背肌（改善圓肩）",
    sets: 3, reps: 15, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 15 kg 開始",
    setupShort: "面向椅背反坐，角度插銷較到最前，手把與肩同高",
    setup: [
      "同夾胸相反：將手臂桿頂部插銷較到最前面位置，然後面向椅背「反住坐」令胸口貼實椅背。",
      "調凳高令握住把手時，雙臂大概同膊頭平齊。",
      "插 10 至 15 kg 輕配重，後束肌細唔好貪重。"
    ],
    steps: [
      "沉肩、收緊胸口貼背，手肘微曲並保持固定角度。",
      "呼氣帶動雙手向外後方打開，直到身體兩側成直線即可。",
      "停頓半秒感受膊頭後面痠脹，吸氣慢慢放返去。"
    ],
    breath: "打開呼氣 · 合埋吸氣",
    pitfall: "唔好用夾背中背肌死拉到太後，覺得頸緊就即刻放鬆斜方肌。"
  },
  {
    id: "sh-db-lat",
    bodyPart: "shoulders",
    name: "啞鈴側平舉",
    en: "Dumbbell Lateral Raise",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-lateral-raise",
    muscles: "中三角肌（膊頭線條）",
    sets: 3, reps: 15, restSec: 45, weightKg: 4, timedSec: null,
    weightHint: "新手真係唔使怕輕，每邊 2 至 5 kg 已好夠",
    setupShort: "企穩微前傾，拎 2 至 5 kg 啞鈴放喺身體兩側",
    setup: [
      "雙手各拎一對 2 至 5 kg 啞鈴，企直雙腳與肩同寬。",
      "上身可極輕微前傾 5 度，沉肩並保持手肘微曲。"
    ],
    steps: [
      "呼氣想像將兩隻手向左右兩邊嘅「牆壁」推遠，抬高至與肩同高即可。",
      "頂點維持手肘同手腕差不多高，停頓半秒。",
      "吸氣用 2 秒慢慢放低到大髀外側少少，唔好完全卸力。"
    ],
    breath: "舉起呼氣 · 放低吸氣",
    pitfall: "千祈唔好甩腰衝量（變成搖擺），做得越慢越冇借力先有效。"
  },
  {
    id: "sh-rear-delt-row",
    bodyPart: "shoulders",
    name: "繩索面拉（後束划船）",
    en: "Cable Rope Face Pulls",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "machine-face-pulls",
    muscles: "後三角肌・菱形肌・肩袖穩定",
    sets: 3, reps: 15, restSec: 60, weightKg: 12, timedSec: null,
    weightHint: "新手建議由 7.5 至 15 kg 開始",
    setupShort: "滑輪較到面高或胸上，用雙頭粗麻繩（Rope）",
    setup: [
      "將龍門架滑輪較到大約與眼／面齊高，扣上雙頭麻繩（Tricep Rope）。",
      "雙手握住麻繩兩端，向後退兩步企穩，可前後腳站立更穩陣。",
      "新手設 7.5 至 15 kg 試力。"
    ],
    steps: [
      "雙臂向前伸直，沉肩收腹，視線望住繩結。",
      "呼氣將麻繩向面孔兩側拉開，同時手肘向外打開並略微高過或平齊膊頭。",
      "拉到額頭兩側停頓 1 秒，再吸氣慢慢放返出去。"
    ],
    breath: "拉開呼氣 · 放回吸氣",
    pitfall: "長期對住電腦最需要呢個動作，記住唔好用後仰個身去扯條繩。"
  },

  // ---- ARMS (5) ----
  {
    id: "ar-preacher-curl",
    bodyPart: "arms",
    name: "牧師凳二頭彎舉機",
    en: "Lever Preacher Curl",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-preacher-curl",
    muscles: "肱二頭肌（手臂前側）",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 15 kg 開始",
    setupShort: "腋下卡貼斜墊頂邊，手肘正對轉軸中心",
    setup: [
      "調校座椅高度，令坐低時腋窩剛剛舒適貼住斜墊最頂邊緣。",
      "整條上臂後側貼實斜墊，手肘位置應對準側邊轉軸。",
      "插 10 至 15 kg 輕配重，掌心向上反手握穩把手。"
    ],
    steps: [
      "起始手臂接近伸直（留少少微曲保護手肘韌帶）。",
      "呼氣用二頭肌發力將把手彎向膊頭方向，停頓 1 秒擠壓。",
      "吸氣慢慢用 2 秒放低還原，全程上臂唔好離開斜墊。"
    ],
    breath: "彎起呼氣 · 放低吸氣",
    pitfall: "落到最底千祈唔好用「衝擊力」猛直手肘，保護手肘腱最重要。"
  },
  {
    id: "ar-rope-pushdown",
    bodyPart: "arms",
    name: "繩索三頭下壓",
    en: "Cable Rope Pushdown",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "cable-rope-pushdown",
    muscles: "肱三頭肌（手臂後側拜拜肉）",
    sets: 3, reps: 12, restSec: 60, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 17.5 kg 開始",
    setupShort: "滑輪升到最高格，扣上麻繩，手肘夾實腰側",
    setup: [
      "將滑輪移到最頂端，扣上雙頭麻繩（Rope）。",
      "雙手捉實麻繩末端接近膠球位，退半步上身極輕微前傾。",
      "夾緊雙肘貼住身體兩側（肋骨旁），先插 10 至 17.5 kg。"
    ],
    steps: [
      "上臂好似用膠水痴實喺腰兩側唔准郁，只准前臂郁動。",
      "呼氣向下壓直手臂，去到最底順勢將繩頭向兩邊拉開少少。",
      "停頓半秒擠壓手臂後側，吸氣慢慢放返上至手肘成 90 度左右。"
    ],
    breath: "下壓呼氣 · 放上吸氣",
    pitfall: "最常見錯誤係用膊頭同成個人壓落去借力，記得手肘位置要釘死唔郁。"
  },
  {
    id: "ar-overhead-ext",
    bodyPart: "arms",
    name: "繩索過頭三頭伸展",
    en: "Cable Overhead Triceps Extension",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "cable-rope-overhead-tricep-extension",
    muscles: "肱三頭肌長頭",
    sets: 3, reps: 12, restSec: 60, weightKg: 12, timedSec: null,
    weightHint: "新手建議由 7.5 至 15 kg 開始",
    setupShort: "背對龍門架，滑輪放喺腰至肩高位置",
    setup: [
      "將滑輪調到大概同肩部或腰部平齊位置，扣好雙頭麻繩。",
      "雙手拎起麻繩轉身「背對」機器，前後腳站穩，上身微微前傾。",
      "雙臂抬到頭頂兩側，手肘屈曲貼近耳仔旁邊。"
    ],
    steps: [
      "收緊肚腩唔好塌腰，固定上臂唔亂晃。",
      "呼氣將前臂向前上方伸直推出，並喺末端輕輕拉開繩頭。",
      "停頓半秒後，吸氣慢慢曲肘放返去後腦勺附近，感受到三頭肌拉長。"
    ],
    breath: "伸直呼氣 · 屈肘吸氣",
    pitfall: "手肘唔好向兩側張得太開，如果覺得肩膊唔舒服可以調低少少滑輪高度。"
  },
  {
    id: "ar-db-curl",
    bodyPart: "arms",
    name: "啞鈴交替二頭彎舉",
    en: "Dumbbell Alternate Biceps Curl",
    equipment: "dumbbell",
    equipmentLabel: "啞鈴",
    slug: "dumbbell-curl",
    muscles: "肱二頭肌・前臂屈肌",
    sets: 3, reps: 12, restSec: 45, weightKg: 6, timedSec: null,
    weightHint: "左右各 12 下，新手每手 4 至 8 kg",
    setupShort: "雙手垂喺大腿兩側，手肘貼腰唔好搖背",
    setup: [
      "雙手各拎一隻 4 至 8 kg 啞鈴自然垂喺身體兩側。",
      "企直沉肩收腹，雙腳與肩同寬企穩。"
    ],
    steps: [
      "呼氣，單邊手肘貼住腰側，將啞鈴向上彎起同時慢慢轉到掌心向上。",
      "彎到最高點輕輕擠壓二頭肌半秒。",
      "吸氣控制住慢慢放低返去，然後換另一邊手交替進行。"
    ],
    breath: "舉起呼氣 · 放低吸氣",
    pitfall: "唔好用腰前後甩啞鈴借力，覺得唔夠力甩腰就減 2 kg 效果更好。"
  },
  {
    id: "ar-assisted-dip",
    bodyPart: "arms",
    name: "坐姿三頭撐體機",
    en: "Machine Dips",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-dips",
    muscles: "肱三頭肌・下胸肌・前三角肌",
    sets: 3, reps: 10, restSec: 75, weightKg: 25, timedSec: null,
    weightHint: "新手建議由 20 至 30 kg 開始（插銷越大越重）",
    setupShort: "調凳高令把手喺腰胸之間，上身貼實背墊唔縮肩",
    setup: [
      "調校座椅高度，令坐低後雙手握把手時，手肘大約屈曲成 90 度、把手喺腰胸之間。",
      "如部機有壓腿護墊，先調低壓穩大髀，避免撐落去時個人浮起。",
      "插 20 至 30 kg 試力（呢部係普通配重機，插銷越大越重），雙肩下沉貼實背墊。"
    ],
    steps: [
      "保持上身挺直、沉肩（唔好縮起頸），手肘向後靠實身體兩側。",
      "呼氣用三頭肌發力將把手向下壓直，手肘留少少微曲唔鎖死。",
      "底部停頓半秒擠壓手臂後側，吸氣慢慢控制住還原至大約 90 度。"
    ],
    breath: "下壓呼氣 · 還原吸氣",
    pitfall: "唔好用身體重量壓落去或者聳起膊頭借力，感覺肩前拉扯就要減輕配重或縮細幅度。"
  },

  // ---- CORE (5) ----
  {
    id: "co-seated-crunch",
    bodyPart: "core",
    name: "坐姿捲腹機",
    en: "Lever Seated Crunch",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "machine-crunch",
    muscles: "腹直肌（上腹與中腹）",
    sets: 3, reps: 15, restSec: 45, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 10 至 20 kg 開始",
    setupShort: "調凳高令胸墊貼胸口，專注用肚腩捲埋而唔係用手拉",
    setup: [
      "調校座椅高度，坐穩後令軟墊自然貼住胸口正中（或雙手輕扶上方把手）。",
      "雙腳卡喺腳墊後面固定下肢，插 10 至 20 kg 輕重量。",
      "上身靠後放鬆但保持腹肌有微張力。"
    ],
    steps: [
      "呼氣，想像要將「肋骨向盆骨捲埋」咁縮起肚腩，帶動上身向前捲曲。",
      "去到最底停頓 1 秒用力收緊腹肌。",
      "吸氣慢慢控制返到起始位置，保持配重唔撞底。"
    ],
    breath: "捲埋呼氣 · 還原吸氣",
    pitfall: "唔好用雙手死扯把手或者用頸猛向前點，手臂只係搭喺度，核心先係主角。"
  },
  {
    id: "co-cable-crunch",
    bodyPart: "core",
    name: "跪姿繩索捲腹",
    en: "Cable Kneeling Crunch",
    equipment: "cable",
    equipmentLabel: "繩索",
    slug: "kneeling-cable-crunch",
    muscles: "腹直肌整體",
    sets: 3, reps: 15, restSec: 45, weightKg: 15, timedSec: null,
    weightHint: "新手建議由 12.5 至 20 kg 開始",
    setupShort: "滑輪升頂扣麻繩，地下鋪墊跪低，繩放耳仔兩側",
    setup: [
      "將龍門架滑輪移到最高位，扣上雙頭麻繩。",
      "喺機器前鋪一塊瑜伽墊跪低（離鐵柱約一步距離）。",
      "雙手抓實麻繩拉到耳仔／頭頂兩側並鎖死位置，臀部固定位置唔坐落腳踭。"
    ],
    steps: [
      "臀部同大腿全程釘死垂直，好似只有腹肌做鉸鏈。",
      "呼氣用力將腰背向前捲成「C 字形」，手肘向膝蓋／大髀方向捲落。",
      "最低點停頓擠壓 1 秒，吸氣慢慢伸展開腹肌回到起始位。"
    ],
    breath: "捲落呼氣 · 伸開吸氣",
    pitfall: "好多人會做成「坐落腳踭拜神」，咁會變咗臀同手臂發力，屁股要全程留喺高位！"
  },
  {
    id: "co-captains-chair",
    bodyPart: "core",
    name: "雙槓／羅馬椅抬膝",
    en: "Dip-Bar Knee Raise",
    equipment: "machine",
    equipmentLabel: "健身室器械",
    slug: "dip-bar-knee-raise",
    muscles: "下腹肌・髖屈肌",
    sets: 3, reps: 12, restSec: 45, weightKg: 0, timedSec: null,
    weightHint: "徒手即可，做唔到直腿可以先屈膝抬腿",
    setupShort: "雙手撐穩雙槓（或前臂墊實羅馬椅），慢慢抬膝唔好揈",
    setup: [
      "可用雙槓撐體架（示範動作：雙手伸直撐穩把手、沉肩唔聳頸），或者用羅馬椅（Captain's Chair）令成條前臂貼穩軟墊。",
      "若機器有後方靠墊，將背部同後腰貼實靠墊；純雙槓版就收緊核心保持上身垂直穩定。",
      "雙腿自然垂低並微收腹肌，穩定晒先開始。"
    ],
    steps: [
      "呼氣收緊下腹，慢慢向上抬高雙膝至大髀接近或超過水平。",
      "高點嘗試輕輕捲起尾龍骨向上，停頓半秒。",
      "吸氣用 2 秒慢慢放低雙腿，煞住車唔好前後擺動。"
    ],
    breath: "抬膝呼氣 · 放低吸氣",
    pitfall: "千祈唔好靠揈腳慣性借力，一停低腳步控制返先真正練到下腹。"
  },
  {
    id: "co-dead-bug",
    bodyPart: "core",
    name: "死蟲式核心穩定",
    en: "Dead Bug",
    equipment: "bodyweight",
    equipmentLabel: "徒手",
    slug: "dead-bug",
    muscles: "深層核心（腹橫肌）・腰椎穩定",
    sets: 3, reps: 0, restSec: 30, weightKg: 0, timedSec: 40,
    weightHint: "計時 40 秒，慢動作優先",
    setupShort: "平躺瑜伽墊，腰背全程死死壓實地板唔留空隙",
    setup: [
      "平躺喺墊上面，雙手垂直舉向天花板，雙膝屈曲成 90 度抬起似張倒轉凳。",
      "關鍵一步：收緊肚腩令後腰「完全貼實地面」，下面攝唔到隻手掌入去。"
    ],
    steps: [
      "吸氣同時，緩慢將「左手同右腳」分別向頭頂同地面延伸（但唔貼地）。",
      "確認後腰依然貼死地面唔可以離地拱起！",
      "呼氣收返手臂同腳去中間起始位，然後換「右手同左腳」交替進行。"
    ],
    breath: "延伸吸氣 · 收回呼氣",
    pitfall: "只要覺得條下腰拱起離地，就代表延伸得太低，即刻縮細幅度。"
  },
  {
    id: "co-plank-twist",
    bodyPart: "core",
    name: "標準肘撐平板支撐",
    en: "Front Plank on Elbows",
    equipment: "bodyweight",
    equipmentLabel: "徒手",
    slug: "front-plank",
    muscles: "核心全面・腹橫肌・肩胛穩定",
    sets: 3, reps: 0, restSec: 40, weightKg: 0, timedSec: 45,
    weightHint: "計時 45 秒，全程保持穩定唔塌腰",
    setupShort: "手肘正正放喺膊頭正下方，夾緊屁股唔塌腰",
    setup: [
      "鋪好訓練墊，用雙手前臂撐地，手肘正正對準膊頭正下方。",
      "雙腳向後伸直，腳尖撐地，收腹夾臀令頭、背、臀、腳成一條直線。"
    ],
    steps: [
      "雙手前臂微微向地下推穩，保持上背平穩唔聳肩、唔塌膊。",
      "肚臍向內微收、輕夾臀部，視線望住雙手前方墊面令頸部保持中立。",
      "全程維持靜態直線姿勢直至倒數完成，千祈唔好閉氣。"
    ],
    breath: "平穩慢呼吸 · 切忌閉氣",
    pitfall: "唔好將屁股翹得太高似三角形，亦唔好塌腰壓住脊椎。"
  }
]

export const FITNESS_EX_MAP: Record<string, FitnessExercise> = Object.fromEntries(
  FITNESS_EXERCISES.map((e) => [e.id, e]),
)

export const SPLITS: Record<SplitId, SplitDef> = {
  ppl: {
    id: "ppl",
    short: "推拉腿",
    name: "推拉腿 PPL 循環",
    desc: "推日 → 拉日 → 腿臀 → 休息日（3 練 1 休）",
    days: [
      {
        key: "push",
        title: "胸肩推日",
        label: "推日（胸＋肩＋三頭）",
        parts: ["chest", "shoulders", "arms"],
        machineIds: ["ch-chest-press", "ch-pec-deck", "sh-machine-press", "sh-machine-lat", "ar-rope-pushdown"],
        freeIds: ["ch-db-bench", "ch-pushup", "sh-db-lat", "sh-rear-delt-row", "ar-overhead-ext"]
      },
      {
        key: "pull",
        title: "背臂拉日",
        label: "拉日（背＋後束＋二頭）",
        parts: ["back", "arms"],
        machineIds: ["bk-lat-pulldown", "bk-cable-row", "bk-high-row", "sh-reverse-fly", "ar-preacher-curl"],
        freeIds: ["bk-assisted-pullup", "bk-cable-row", "sh-rear-delt-row", "ar-db-curl", "co-dead-bug"]
      },
      {
        key: "legs",
        title: "腿臀核心日",
        label: "腿臀日（腿＋臀＋核心）",
        parts: ["legs", "glutes", "core"],
        machineIds: ["lg-leg-press", "lg-leg-ext", "lg-leg-curl", "gl-abduction", "co-seated-crunch"],
        freeIds: ["lg-goblet-squat", "gl-db-rdl", "gl-db-lunge", "gl-bridge", "co-dead-bug"]
      },
      {
        key: "rest",
        title: "主動恢復日",
        label: "休息日 · 輕核心與伸展",
        parts: ["rest"],
        isRest: true,
        machineIds: ["co-dead-bug", "co-plank-twist", "gl-bridge"],
        freeIds: ["co-dead-bug", "co-plank-twist", "gl-bridge"]
      }
    ]
  },
  bodypart: {
    id: "bodypart",
    short: "部位分化",
    name: "部位分化循環",
    desc: "每次專注 1 至 2 個部位，適合每日短練 25 分鐘",
    days: [
      {
        key: "chest",
        title: "胸部訓練",
        label: "胸部專項",
        parts: ["chest"],
        machineIds: ["ch-chest-press", "ch-incline-press", "ch-pec-deck", "ch-pushup"],
        freeIds: ["ch-db-bench", "ch-pushup", "ch-pec-deck", "ar-assisted-dip"]
      },
      {
        key: "back",
        title: "背部訓練",
        label: "背部專項",
        parts: ["back"],
        machineIds: ["bk-lat-pulldown", "bk-cable-row", "bk-high-row", "bk-back-ext"],
        freeIds: ["bk-assisted-pullup", "bk-cable-row", "bk-back-ext", "sh-rear-delt-row"]
      },
      {
        key: "legs",
        title: "腿部訓練",
        label: "腿部專項",
        parts: ["legs"],
        machineIds: ["lg-leg-press", "lg-leg-ext", "lg-leg-curl", "lg-calf-raise"],
        freeIds: ["lg-goblet-squat", "gl-db-rdl", "gl-db-lunge", "lg-calf-raise"]
      },
      {
        key: "rest1",
        title: "主動恢復日",
        label: "休息日 · 輕核心",
        parts: ["rest"],
        isRest: true,
        machineIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"],
        freeIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"]
      },
      {
        key: "shoulders",
        title: "肩膊訓練",
        label: "肩膊專項",
        parts: ["shoulders"],
        machineIds: ["sh-machine-press", "sh-machine-lat", "sh-reverse-fly", "sh-rear-delt-row"],
        freeIds: ["sh-machine-press", "sh-db-lat", "sh-rear-delt-row", "co-dead-bug"]
      },
      {
        key: "glutes-core",
        title: "臀部＋核心",
        label: "臀部＋核心",
        parts: ["glutes", "core"],
        machineIds: ["gl-abduction", "gl-cable-kickback", "co-seated-crunch", "co-captains-chair"],
        freeIds: ["gl-bridge", "gl-db-rdl", "co-dead-bug", "co-plank-twist"]
      },
      {
        key: "arms",
        title: "手臂訓練",
        label: "手臂專項（二頭＋三頭）",
        parts: ["arms"],
        machineIds: ["ar-preacher-curl", "ar-rope-pushdown", "ar-overhead-ext", "ar-assisted-dip"],
        freeIds: ["ar-db-curl", "ar-rope-pushdown", "ar-overhead-ext", "co-plank-twist"]
      },
      {
        key: "rest2",
        title: "主動恢復日",
        label: "休息日 · 輕核心",
        parts: ["rest"],
        isRest: true,
        machineIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"],
        freeIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"]
      }
    ]
  },
  beginner: {
    id: "beginner",
    short: "新手 3 日",
    name: "新手 3 日上肢/下肢",
    desc: "一週 3 練，動作最簡單易上手，最啱剛開始入 Gym",
    days: [
      {
        key: "upper",
        title: "上肢器械日",
        label: "上肢（胸＋背＋肩）",
        parts: ["chest", "back", "shoulders"],
        machineIds: ["ch-chest-press", "bk-lat-pulldown", "bk-cable-row", "sh-machine-press"],
        freeIds: ["ch-db-bench", "ch-pushup", "bk-cable-row", "sh-db-lat"]
      },
      {
        key: "lower",
        title: "下肢腿臀日",
        label: "下肢（腿＋臀）",
        parts: ["legs", "glutes"],
        machineIds: ["lg-leg-press", "lg-leg-ext", "lg-leg-curl", "gl-abduction"],
        freeIds: ["lg-goblet-squat", "gl-db-rdl", "gl-bridge", "gl-db-lunge"]
      },
      {
        key: "rest",
        title: "主動恢復日",
        label: "休息日 · 伸展恢復",
        parts: ["rest"],
        isRest: true,
        machineIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"],
        freeIds: ["co-dead-bug", "gl-bridge", "co-plank-twist"]
      },
      {
        key: "full-core",
        title: "全身＋核心日",
        label: "全身＋核心穩定",
        parts: ["core", "chest", "arms"],
        machineIds: ["ch-pec-deck", "ar-rope-pushdown", "co-seated-crunch", "co-dead-bug"],
        freeIds: ["ch-pushup", "ar-db-curl", "co-dead-bug", "co-plank-twist"]
      }
    ]
  }
}

/* =========================================================
 * Date & Formatting Helpers
 * ========================================================= */
export function toDayStr(d: Date = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function addDays(dateStr: string, offset: number): string {
  const [y, m, d] = dateStr.split('-').map(Number)
  const dt = new Date(y, m - 1, d + offset)
  return toDayStr(dt)
}

export function daysAgo(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const [y, m, d] = dateStr.split('-').map(Number)
  const target = new Date(y, m - 1, d)
  return Math.round((today.getTime() - target.getTime()) / 86400000)
}

export function formatShortDate(dateStr: string): string {
  const diff = daysAgo(dateStr)
  if (diff === 0) return '今日'
  if (diff === 1) return '尋日'
  if (diff === 2) return '前日'
  const [, m, d] = dateStr.split('-').map(Number)
  return `${m}月${d}日`
}

export function formatClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec))
  const mm = String(Math.floor(s / 60)).padStart(2, '0')
  const ss = String(s % 60).padStart(2, '0')
  return `${mm}:${ss}`
}

export function estimateFitnessKcal(
  minutes: number,
  weightKg: number,
  isRest = false,
): number {
  const met = isRest ? MET_MOBILITY : MET_STRENGTH
  return kcalForMet(met, weightKg, minutes)
}

export function estimateMinutes(
  exList: FitnessExercise[],
  isRest = false,
): number {
  if (isRest) return 10
  let sec = 0
  exList.forEach((ex) => {
    const perSet = ex.timedSec ? ex.timedSec + 20 : 45
    sec += ex.sets * perSet + Math.max(0, ex.sets - 1) * ex.restSec + 45
  })
  return Math.max(8, Math.round(sec / 60))
}

export function defaultFitnessState(): FitnessState {
  return {
    splitId: 'ppl',
    mode: 'machine',
    soundOn: true,
    monthlyGoal: 12,
    history: [],
  }
}

/* =========================================================
 * Recovery & Recommendation Logic
 * ========================================================= */
export function getSortedHistory(history: WorkoutRecord[]): WorkoutRecord[] {
  return [...history].sort((a, b) => b.date.localeCompare(a.date))
}

export function getStreakCount(history: WorkoutRecord[]): number {
  const daysSet = new Set(history.map((h) => h.date))
  let streak = 0
  let cursor = daysSet.has(toDayStr()) ? toDayStr() : addDays(toDayStr(), -1)
  while (daysSet.has(cursor)) {
    streak += 1
    cursor = addDays(cursor, -1)
  }
  return streak
}

export function getConsecutiveDaysEndingYesterday(
  history: WorkoutRecord[],
): number {
  const daysSet = new Set(history.map((h) => h.date))
  let count = 0
  let cursor = addDays(toDayStr(), -1)
  while (daysSet.has(cursor)) {
    count += 1
    cursor = addDays(cursor, -1)
  }
  return count
}

export function getLastTrainedDaysAgo(
  history: WorkoutRecord[],
  partId: BodyPartId,
): number | null {
  const sorted = getSortedHistory(history)
  const found = sorted.find((h) => (h.bodyParts || []).includes(partId))
  if (!found) return null
  return daysAgo(found.date)
}

export function getRecoveryPercent(
  history: WorkoutRecord[],
  partId: BodyPartId,
): number {
  const ago = getLastTrainedDaysAgo(history, partId)
  if (ago === null) return 100
  if (ago <= 0) return 15
  const hrs = ago * 24
  const needed = BODY_PART_MAP[partId]?.recoveryHours || 48
  return Math.min(100, Math.round((hrs / needed) * 100))
}

export function getRecommendation(
  state: FitnessState,
  weightKg: number,
  countsTowardAllowance: boolean,
  forceNoRest = false,
): FitnessRecommendation {
  const split = SPLITS[state.splitId] || SPLITS.ppl
  const sorted = getSortedHistory(state.history)
  const yesterdayStr = addDays(toDayStr(), -1)
  const todayStr = toDayStr()
  const trainedYesterday = sorted.find((h) => h.date === yesterdayStr)
  const trainedToday = sorted.find((h) => h.date === todayStr)
  const consecutivePrev = getConsecutiveDaysEndingYesterday(state.history)
  const yParts = trainedYesterday ? trainedYesterday.bodyParts || [] : []

  let chosen: SplitDay = split.days[0]
  let isForcedRest = false

  if (!forceNoRest && consecutivePrev >= 3) {
    chosen = split.days.find((d) => d.isRest) || {
      key: 'rest',
      title: '主動恢復日',
      label: '休息日 · 輕核心與伸展',
      parts: ['rest'],
      isRest: true,
      machineIds: ['co-dead-bug', 'gl-bridge', 'co-plank-twist'],
      freeIds: ['co-dead-bug', 'gl-bridge', 'co-plank-twist'],
    }
    isForcedRest = true
  } else {
    const lastSplitEntry = sorted.find((h) => h.date !== todayStr)
    let startIdx = 0
    if (lastSplitEntry) {
      const idx = split.days.findIndex((d) => d.key === lastSplitEntry.dayKey)
      if (idx >= 0) {
        startIdx = (idx + 1) % split.days.length
      }
    }

    for (let i = 0; i < split.days.length; i++) {
      const cand = split.days[(startIdx + i) % split.days.length]
      if (cand.isRest) {
        if (forceNoRest) continue
        if (consecutivePrev >= 3) {
          chosen = cand
          break
        }
        continue
      }
      const primary = cand.parts[0]
      if (primary === 'rest' || !yParts.includes(primary)) {
        chosen = cand
        break
      }
    }
  }

  const ids = state.mode === 'free' ? chosen.freeIds : chosen.machineIds
  const exercises = ids
    .map((id) => FITNESS_EX_MAP[id])
    .filter((x): x is FitnessExercise => !!x)
  const estMin = estimateMinutes(exercises, !!chosen.isRest)
  const estKcal = estimateFitnessKcal(estMin, weightKg, !!chosen.isRest)
  const allowanceKcal = allowanceKcalFor(estKcal, countsTowardAllowance)

  const reasons: string[] = []
  if (trainedToday) {
    reasons.push(
      `你今日已經完成「${trainedToday.title}」，如無特別需要可以留返聽日再操。`,
    )
  }
  if (chosen.isRest) {
    if (isForcedRest) {
      reasons.push(
        `你已經連續練咗 ${consecutivePrev} 日，肌肉同神經需要時間修復，今日休息反而會大隻得更快。`,
      )
    } else {
      reasons.push(
        `啱啱行完一輪 ${split.short} 循環，今日排咗主動恢復日，避免累積疲勞。`,
      )
    }
    if (trainedYesterday) {
      const yNames = yParts
        .map((id) => BODY_PART_MAP[id]?.name)
        .filter(Boolean)
        .join('、')
      reasons.push(
        `尋日練過「${yNames}」，今日只建議做 10 分鐘低衝擊核心穩定或行路。`,
      )
    }
  } else {
    if (trainedYesterday) {
      const yNames = yParts
        .map((id) => BODY_PART_MAP[id]?.name)
        .filter(Boolean)
        .join('、')
      reasons.push(
        `尋日練咗「${yNames}」，今日避開重複部位，等尋日組肌肉可以安心修復。`,
      )
    } else {
      reasons.push(
        `尋日冇重訓，身體精力充足，適合直接跟住 ${split.short} 循環推進。`,
      )
    }
    const primaryId = chosen.parts[0]
    if (primaryId !== 'rest') {
      const primaryName = BODY_PART_MAP[primaryId]?.name || '呢組肌肉'
      const ago = getLastTrainedDaysAgo(state.history, primaryId)
      if (ago === null) {
        reasons.push(
          `最近仲未有「${primaryName}」記錄，今日補返呢塊進度最均勻。`,
        )
      } else {
        reasons.push(
          `距離上次練「${primaryName}」已經 ${ago} 日，恢復度達 ${getRecoveryPercent(state.history, primaryId)}%，狀態啱啱好。`,
        )
      }
    }
    const weekCount = sorted.filter((h) => daysAgo(h.date) < 7).length
    reasons.push(`近 7 日已練 ${weekCount} 次，跟住節奏唔怕失衡。`)
  }

  return {
    split,
    day: chosen,
    exercises,
    estMin,
    estKcal,
    allowanceKcal,
    reasons,
    trainedToday: !!trainedToday,
  }
}
