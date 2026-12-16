import { convert, pinyin } from 'pinyin-pro'
import type { Segment, Tone } from './analysis'

export type Target = { label: string; mark: string; tone: number; base: number; ambiguous: boolean }
export const names = ['Неясный', 'Ровный', 'Восходящий', 'Нисходяще-восходящий', 'Нисходящий', 'Нейтральный']
export const advice = [
  'Произнесите слог короче и тише предыдущего.',
  'Удерживайте ноту ровно в верхней части своего диапазона.',
  'Начните со средней высоты и поднимите голос к концу.',
  'Опуститесь ниже, затем поднимите голос. В связной речи подъём может исчезнуть.',
  'Начните высоко и резко опустите голос.',
]
const syllables = new Set(
  `a ai an ang ao e ei en eng er o ou m n ng hm hng ê
ba bai ban bang bao bei ben beng bi bian biao bie bin bing bo bu
pa pai pan pang pao pei pen peng pi pian piao pie pin ping po pou pu
ma mai man mang mao me mei men meng mi mian miao mie min ming miu mo mou mu
fa fan fang fei fen feng fo fou fu
da dai dan dang dao de dei den deng di dia dian diao die ding diu dong dou du duan dui dun duo
ta tai tan tang tao te tei teng ti tian tiao tie ting tong tou tu tuan tui tun tuo
na nai nan nang nao ne nei nen neng ni nian niang niao nie nin ning niu nong nou nu nuan nuo nü nüe
la lai lan lang lao le lei leng li lia lian liang liao lie lin ling liu lo long lou lu luan lun luo lü lüe
ga gai gan gang gao ge gei gen geng gong gou gu gua guai guan guang gui gun guo
ka kai kan kang kao ke kei ken keng kong kou ku kua kuai kuan kuang kui kun kuo
ha hai han hang hao he hei hen heng hong hou hu hua huai huan huang hui hun huo
ji jia jian jiang jiao jie jin jing jiong jiu ju juan jue jun
qi qia qian qiang qiao qie qin qing qiong qiu qu quan que qun
xi xia xian xiang xiao xie xin xing xiong xiu xu xuan xue xun
zha zhai zhan zhang zhao zhe zhei zhen zheng zhi zhong zhou zhu zhua zhuai zhuan zhuang zhui zhun zhuo
cha chai chan chang chao che chen cheng chi chong chou chu chua chuai chuan chuang chui chun chuo
sha shai shan shang shao she shei shen sheng shi shou shu shua shuai shuan shuang shui shun shuo
ran rang rao re ren reng ri rong rou ru rua ruan rui run ruo
za zai zan zang zao ze zei zen zeng zi zong zou zu zuan zui zun zuo
ca cai can cang cao ce cen ceng ci cong cou cu cuan cui cun cuo
sa sai san sang sao se sen seng si song sou su suan sui sun suo
ya yan yang yao ye yi yin ying yo yong you yu yuan yue yun
wa wai wan wang wei wen weng wo wu`.split(/\s+/),
)

function latin(token: string): Target {
  const clean = token.toLowerCase().replace(/u:|v/g, 'ü')
  const digits = /^([a-züê]+)([0-5])$/.exec(clean)
  const numeric = digits ? clean : convert(clean, { format: 'symbolToNum' })
  const base = numeric.slice(0, -1)
  const tone = Number(numeric.at(-1)) % 5
  const mark = tone === 0 ? base : convert(numeric)
  if (!syllables.has(base) || !Number.isInteger(tone) || (!digits && (mark !== clean || !tone))) {
    throw Error(
      'Проверьте «' +
        token +
        '». Нужен один слог с тоном, например nǐ, hao3 или ma5. Между слогами ставьте пробел.',
    )
  }
  return { label: token, mark, tone, base: tone, ambiguous: false }
}

// Join written words only when their marked syllables have a unique parse.
// Two valid divisions require the learner to supply a boundary.
function markedWord(word: string): Target[] {
  const numMarks = (s: string) => s.normalize('NFD').match(/[\u0300\u0301\u0304\u030c]/g)?.length ?? 0
  // Unmarked repeated finals in xièxie, māma, etc. Explicit digits win.
  if (numMarks(word) === 1 && word.length % 2 === 0) {
    const first = word.slice(0, word.length / 2)
    const second = word.slice(word.length / 2).toLowerCase()
    if (numMarks(first) && convert(first.toLowerCase(), { format: 'toneNone' }) === second)
      return [latin(first), latin(second + '5')]
  }
  if (numMarks(word) < 2) return [latin(word)]
  const ways: Target[][][] = Array.from({ length: word.length + 1 }, () => [])
  ways[0].push([])
  for (let i = 0; i < word.length; i++) {
    if (!ways[i].length) continue
    for (let j = i + 1; j <= Math.min(i + 7, word.length); j++) {
      const part = word.slice(i, j)
      if (numMarks(part) !== 1 || ways[j].length >= 2) continue
      const base = convert(part.toLowerCase(), { format: 'toneNone' })
      if (!syllables.has(base)) continue
      const num = convert(part.toLowerCase(), { format: 'symbolToNum' })
      if (convert(num) !== part.toLowerCase()) continue
      for (const path of ways[i]) ways[j].push([...path, latin(part)])
    }
  }
  const matches = ways[word.length]
  if (matches.length !== 1) throw Error('Разделите «' + word + '» на слоги пробелами и проверьте тоны.')
  return matches[0]
}

// Only listed reduplications weaken. Words like 天天 retain both tones.
const neutralWords =
  /谢谢|謝謝|看看|听听|聽聽|想想|试试|試試|说说|說說|问问|問問|找找|笑笑|坐坐|等等|星星|朋友|时候|時候|东西|名字|孩子|明白|暖和|舒服|休息|事情|怎么|这么|那么|什么|认识|喜欢|衣服|漂亮|妈妈|爸爸|哥哥|姐姐|妹妹|弟弟|爷爷|奶奶/gu

export function parse(text: string): Target[] {
  if (!text.trim()) return []
  if (text.length > 500) throw Error('Фраза длиннее 500 символов.')
  const out: Target[] = []
  for (const phrase of text.normalize('NFC').split(/[，。！？、,.!?；;\n]+/)) {
    const group: Target[] = []
    for (const word of phrase
      .trim()
      .split(/[\s'’]+/)
      .filter(Boolean)) {
      if (/^\p{Script=Han}+$/u.test(word)) {
        const original = pinyin(word, { type: 'all', toneSandhi: false })
        const actual = pinyin(word, { type: 'all', toneSandhi: true })
        const weak = new Set<number>()
        for (const match of word.matchAll(neutralWords)) {
          weak.add([...word.slice(0, match.index)].length + 1)
        }
        actual.forEach((v, i) => {
          if (!v.isZh || !v.pinyin) throw Error('Нет чтения для «' + v.origin + '». Введите пиньинь.')
          group.push({
            label: v.origin,
            mark: weak.has(i) ? convert(v.pinyin, { format: 'toneNone' }) : v.pinyin,
            tone: weak.has(i) ? 0 : v.num,
            base: original[i].num,
            ambiguous: false,
          })
        })
      } else {
        for (const piece of word.split(/(?<=[0-5])(?=[a-zü])/i)) group.push(...markedWord(piece))
      }
    }
    for (let i = 0; i < group.length; i++) {
      if (group[i].tone !== 3) continue
      let j = i
      while (group[j + 1]?.tone === 3) j++
      if (j - i === 1) {
        group[i].tone = 2
        group[i].mark = convert(convert(group[i].mark, { format: 'symbolToNum' }).slice(0, -1) + '2')
      } else if (j - i > 1) {
        for (let k = i; k < j; k++) group[k].ambiguous = true
      }
      i = j
    }
    out.push(...group)
  }
  if (!out.length) throw Error('В подсказке нет слогов.')
  return out
}

// Repeat only complete phrases with an audible pause between attempts.
export function align(parts: Segment[], targets: Target[]): Target[] {
  const size = targets.length
  if (!size || parts.length < size) return []
  // A complete first phrase followed by isolated practice syllables.
  if (
    size > 1 &&
    parts.length > size &&
    parts.slice(1).every((s, i) => {
      const gap = s.start - parts[i].end
      return i + 1 < size ? gap < 0.6 : gap >= 0.6
    })
  )
    return targets
  if (parts.length % size) return []
  if (parts.length === size) return targets
  for (let i = 1; i < parts.length; i++) {
    const gap = parts[i].start - parts[i - 1].end
    if (gap >= 0.6 !== (i % size === 0)) return []
  }
  return parts.map((_, i) => targets[i % size])
}

export type Verdict = { kind: 'match' | 'miss' | 'info'; message: string }
export function compare(s: Segment, target?: Target): Verdict {
  if (!s.tone) return { kind: 'info', message: s.reason + '. Попробуйте произнести слог отдельно.' }
  if (s.first !== null && s.shortThird) return { kind: 'info', message: s.reason + '.' }
  if (s.interrupted || (s.tone === 5 && s.reason)) return { kind: 'info', message: s.reason + '.' }
  if (s.reason && (!target || target.tone === s.tone)) return { kind: 'info', message: s.reason + '.' }
  if (!target) return { kind: 'info', message: 'Без сверки. ' + description(s.tone) }
  if (target.ambiguous) return { kind: 'info', message: 'Цепочка третьих тонов. Расставьте паузы запятыми.' }
  if (target.tone === 0)
    return s.tone === 5
      ? { kind: 'match', message: 'Короткий безударный слог. Признаки нейтрального тона совпали.' }
      : { kind: 'info', message: 'Нейтральный тон не подтверждён. ' + advice[0] }
  if (s.tone === target.tone)
    return { kind: 'match', message: 'Контур совпал с ' + target.mark + '. ' + description(s.tone) }
  if (target.tone === 3 && (s.tone === 4 || s.tone === 1))
    return {
      kind: 'info',
      message:
        'Цель ' +
        target.mark +
        '. Возможен сокращённый третий тон. Проверьте, достаточно ли низко прозвучал слог.',
    }
  return { kind: 'miss', message: 'Цель ' + target.mark + ' (Т' + target.tone + '). ' + advice[target.tone] }
}
function description(t: Tone) {
  return [
    '',
    'Ровность видна, высоту регистра нужно проверить на слух.',
    'Слышен подъём.',
    'Есть спад и подъём.',
    'Высота снижается.',
    'Слог короче и тише предыдущего.',
  ][t]
}
