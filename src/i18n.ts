const messages = {
  detector: ['Pitch detector', '基频算法', 'Алгоритм'],
  inference: ['Preparing FCPE and analysing audio… First download ≈ 59 MB.', '正在准备 FCPE 并分析音频…首次下载约 59 MB。', 'Подготовка FCPE и анализ звука… При первом запуске загрузится около 59 МБ.'],
  fcpeWeb: ['Open the site over HTTPS or localhost to use FCPE.', '请通过 HTTPS 或 localhost 打开网站以使用 FCPE。', 'Для FCPE откройте сайт через HTTPS или localhost.'],
  fcpeFailed: ['FCPE failed. Check your connection and retry.', 'FCPE 运行失败。请检查网络并重试。', 'Не удалось запустить FCPE. Проверьте соединение и повторите попытку.'],
  pageTitle: ['ToneLab — Mandarin Tone Trainer', 'ToneLab — 普通话声调练习', 'ToneLab — Тренажёр китайских тонов'],
  language: ['Interface language', '界面语言', 'Язык интерфейса'],
  auto: ['Auto', '自动', 'Авто'],
  local: ['Local mode', '本地模式', 'Локальный режим'],
  calibrate: ['Calibration', '校准', 'Калибровка'],
  help: ['How to use', '使用指南', 'Как пользоваться'],
  heading: ['Mandarin Tone Trainer', '普通话声调练习', 'Тренажёр тонов'],
  pace: ['Speech pace', '语速', 'Темп речи'],
  slow: ['Slow speech', '慢速朗读', 'Медленная речь'],
  slowHint: ['Pause between syllables', '音节之间稍作停顿', 'С паузами между слогами'],
  fast: ['Fast speech', '连贯朗读', 'Быстрая речь'],
  fastHint: ['For connected speech', '适合连贯地朗读整句', 'Для связной речи'],
  phrase: ['Practice phrase', '练习短语', 'Фраза для сверки'],
  phraseLabel: ['Chinese characters or pinyin for comparison', '用于比对的汉字或拼音', 'Иероглифы или пиньинь для сверки'],
  phrasePlaceholder: ['Chinese characters or pinyin · optional', '汉字或拼音（选填）', 'Иероглифы или пиньинь · необязательно'],
  clear: ['Clear practice phrase', '清除练习短语', 'Убрать подсказку'],
  examples: ['Examples', '示例', 'Примеры'],
  pitch: ['Pitch contour', '音高曲线', 'Контур голоса'],
  wholeRecording: ['Full recording', '完整录音', 'Вся запись'],
  expandGraph: ['Expand graph', '放大图表', 'Развернуть график'],
  collapseGraph: ['Collapse graph', '缩小图表', 'Свернуть график'],
  plotLabel: ['Voice pitch in hertz and waveform amplitude over time', '基频（赫兹）和波形振幅随时间的变化', 'Частота голоса в герцах и амплитуда записи по времени'],
  startRecording: ['Start recording', '开始录音', 'Начать запись'],
  stopRecording: ['Stop recording', '停止录音', 'Остановить'],
  preparing: ['Preparing…', '正在准备…', 'Подготовка…'],
  playRecording: ['Play recording', '播放录音', 'Прослушать запись'],
  pause: ['Pause', '暂停', 'Пауза'],
  uploadAudio: ['Open audio file', '打开音频文件', 'Загрузить аудиофайл'],
  upload: ['Open file', '打开文件', 'Загрузить'],
  downloadWav: ['Download WAV recording', '下载 WAV 录音', 'Скачать запись в WAV'],
  toneAnalysis: ['Tone analysis', '声调分析', 'Разбор тонов'],
  selectSyllable: ['Select a syllable to hear it', '点击音节即可试听', 'Нажмите на слог, чтобы прослушать'],
  analysisLog: ['Analysis log', '分析日志', 'Лог анализа'],
  trackLegend: ['step=10ms, ±delta, _N=unvoiced ×N, =N=repeat ×N', '步长 10 ms，±差值，_N=无基频 ×N，=N=重复 ×N', 'шаг 10 мс, ±приращение, _N=без F0 ×N, =N=повтор ×N'],
  copy: ['Copy', '复制', 'Скопировать'],
  copied: ['Copied', '已复制', 'Скопировано'],
  collapseLog: ['Collapse log', '收起日志', 'Свернуть лог'],
  expandLog: ['Expand log', '展开日志', 'Развернуть лог'],
  calTitle: ['Voice calibration', '音域校准', 'Калибровка голоса'],
  calClose: ['Close calibration', '关闭校准', 'Закрыть калибровку'],
  calIntro: ['Sustain an “ah” at a comfortable higher pitch, then at a comfortable lower pitch. Hold each for 2 seconds.', '先用舒适的较高音发“啊”，再用较低音发“啊”。每次保持 2 秒。', 'Протяните «а» сначала повыше, затем пониже. Выберите удобную высоту и удерживайте её по 2 секунды.'],
  higher: ['Higher', '高音', 'Выше'],
  lower: ['Lower', '低音', 'Ниже'],
  calGraph: ['Voice pitch over the last three seconds', '过去 3 秒的音高', 'Высота голоса за последние три секунды'],
  startCalibration: ['Start calibration', '开始校准', 'Начать калибровку'],
  skip: ['Skip', '跳过', 'Пропустить'],
  downloadJson: ['Download JSON', '下载 JSON', 'Скачать JSON'],
  openJson: ['Open JSON', '打开 JSON', 'Загрузить JSON'],
  reset: ['Reset', '重置', 'Сбросить'],
  close: ['Close', '关闭', 'Закрыть'],
  guideDemo: ['Try the *synthetic demo* with four vowel sounds when you open the page. It shows how the graph works. Use a native speaker’s recording as a pronunciation model.', '打开页面后，可以试听由四个元音组成的*合成示例*，了解图表的用法。练习发音时，请参考母语者的录音。', 'При открытии звучание можно проверить на *синтетическом демо* из четырёх гласных. Это пример работы графика, а не образец речи носителя.'],
  guideTarget: ['1. Enter a practice phrase or clear the field', '1. 输入练习短语或清空输入框', '1. Задайте цель или очистите поле'],
  guideTargetInput: ['Type a phrase or open a TXT file from Examples. Use Chinese characters or pinyin with tone marks or numbers, for example *你好*, *nǐ hǎo*, or *ni3 hao3*. Use 5 or 0 for the neutral tone. For 谢谢, you can enter xièxie or xie4xie5. If a character has several readings, check the preview and enter pinyin if needed.', '输入短语，或通过“示例”打开 TXT 文件。可以输入汉字、带声调符号的拼音或带数字的拼音，如 *你好*、*nǐ hǎo* 或 *ni3 hao3*。轻声用 5 或 0 表示。谢谢可写成 xièxie 或 xie4xie5。遇到多音字时，请核对预览中的读音，必要时直接输入拼音。', 'Введите фразу или откройте TXT через «Примеры». Подойдут иероглифы или пиньинь с тонами, например *你好*, *nǐ hǎo* или *ni3 hao3*. Нейтральный тон обозначьте 5 или 0. Для 谢谢 подойдут xièxie и xie4xie5. Для многозначных иероглифов проверьте чтение в поле и при необходимости укажите пиньинь.'],
  guideSandhi: ['When two third tones occur together, the first becomes a second tone. Use commas to separate groups. For Chinese characters, the dictionary also accounts for tone changes in 一 and 不. When entering pinyin, use the tones you pronounce.', '两个三声相连时，前一个三声读作二声。用逗号划分音节组。输入汉字时，词典也会处理“一”和“不”的变调。输入拼音时，请标注实际读出的声调。', 'В паре третьих тонов первый заменяется на второй. Запятая разделяет группы. Для иероглифов словарь также учитывает изменения 一 и 不. В пиньине указывайте их произносимый тон.'],
  guideRecord: ['2. Record your voice', '2. 录下自己的声音', '2. Запишите голос'],
  guideCal: ['You can measure your vocal range before your first recording. Hold “ah” for two seconds at a higher pitch, then for two seconds at a lower pitch. On the recording graph, purple marks the upper limit and green the lower limit. Your browser saves the profile. Use the Calibration menu to transfer it as JSON.', '首次录音前可以测量音域。先用较高音持续发“啊”两秒，再用较低音发两秒。录音图上的紫线标记音域上限，绿线标记下限。校准数据保存在浏览器中，可通过“校准”菜单导出或导入 JSON 文件。', 'При первой записи можно измерить диапазон голоса. Удерживайте «а» две секунды повыше и две пониже. Фиолетовая линия на графике записи обозначает верхнюю границу, зелёная — нижнюю. Профиль хранится в браузере. В меню «Калибровка» его можно перенести через JSON.'],
  guidePace: ['In slow mode, pause between syllables. In fast mode, speak naturally. The app estimates syllable boundaries. Record up to 60 seconds or open an audio file up to 32 MB. This tab processes the audio locally and clears it when you reload.', '慢速模式下，音节之间请稍作停顿。连贯模式下可以自然朗读，音节边界为估算值。最多可录制 60 秒，也可以打开不超过 32 MB 的音频文件。音频在当前页面本地处理，刷新页面后会清除。', 'В медленном режиме делайте паузы между слогами. В быстром говорите связно, границы будут приблизительными. Запишите до 60 секунд или откройте аудиофайл до 32 МБ. Звук обрабатывается в этом окне, после перезагрузки запись исчезнет.'],
  guideCheck: ['3. Check the pitch contour', '3. 查看音高曲线', '3. Проверьте контур'],
  guideGraph: ['The line shows fundamental frequency in hertz. The waveform underneath shows amplitude. Gaps indicate that the app could not measure a stable pitch. Click the graph to play from that point, or select a syllable. For long recordings, the app zooms in on the selected syllable.', '曲线表示基频（赫兹），下方的波形表示振幅。曲线断开时，表示该处无法测得稳定的基频。点击图表可以从该位置播放，也可以选择单个音节。录音较长时，图表会放大所选音节。', 'Линия показывает основную частоту (Гц), волна под ней — амплитуду. Пробелы в линии означают, что устойчивой частоты нет. Нажмите на график для воспроизведения с нужного места или выберите отдельный слог. В длинной записи выбранный участок откроется крупнее.'],
  guideAccuracy: ['The app estimates tones from the pitch contour. Check by ear whether a flat contour is high enough. A shortened third tone and the neutral tone can be hard to identify. The app does not recognize words. It looks for a short, quiet syllable after a stressed one to estimate tone 5. With a weak signal, “Tone 5?” means the app could not measure pitch. When repeating a phrase, pause for at least 0.6 seconds between attempts and use shorter pauses within the phrase.', '声调编号根据音高走势估算。曲线平稳时，还需要听一听音高是否足够高。半三声和轻声有时难以判断。程序不识别词语。重读音节后出现短而轻的音节时，程序可能将其判为轻声（第 5 声）。信号太弱时，“第 5 声？”表示未能测得音高。重复练习同一句时，两遍之间至少停顿 0.6 秒，句内停顿要更短。', 'Номер тона — гипотеза по форме. Ровный контур сам по себе не доказывает высокий регистр. Сокращённый третий и нейтральный тоны неоднозначны. Программа не распознаёт слова. Тон 5 определяется по короткому тихому слогу после ударного. При слабом сигнале «5 тон?» означает, что высоту измерить не удалось. Для повторов фразы делайте паузу от 0,6 с между попытками и короче внутри фразы.'],
  guideLog: ['The log includes the practice phrase, frequencies and comparison results. To share them for review, copy the log and save the WAV recording separately.', '日志包含练习短语、频率和比对结果。如需请别人帮忙分析，可以复制日志，并另外保存 WAV 录音。', 'Лог содержит текст подсказки, частоты и результаты сверки. Для разбора можно скопировать его и отдельно сохранить WAV.'],
  reopenDemo: ['Reload demo', '重新打开示例', 'Открыть демо заново'],
  licenses: ['Library and font licenses', '第三方库和字体许可证', 'Лицензии библиотек и шрифта'],
  hz: ['Hz', '赫兹', 'Гц'],
  seconds: ['{0} s', '{0} 秒', '{0} с'],
  tone: ['Tone {0}', '第 {0} 声', '{0} тон'],
  uncertainTone: ['Tone {0}?', '第 {0} 声？', '{0} тон?'],
  unstablePitch: ['No stable F0', '无稳定基频', 'Без устойчивой F0'],
  noPitch: ['No F0', '无基频', 'нет F0'],
  low: ['Low', '低平', 'Низкий'],
  dipRise: ['Falling–rising', '先降后升', 'Спад и подъём'],
  unidentifiedTone: ['Tone undetermined', '无法判断声调', 'Тон не определён'],
  targetSummary: ['Target {0} · T{1} · {2}', '目标 {0} · 第 {1} 声 · {2}', 'Цель {0} · Т{1} · {2}'],
  syllableCount: ['{0} syllable', '{0} 个音节', '{0} слог'],
  syllableCountFew: ['{0} syllables', '{0} 个音节', '{0} слога'],
  syllableCountMany: ['{0} syllables', '{0} 个音节', '{0} слогов'],
  digitalSilence: ['Digital silence at {0} s ({1} ms). Possible audio dropout.', '在 {0} 秒处检测到数字静音（{1} 毫秒），音频可能中断。', 'Цифровая тишина на {0} с ({1} мс). Возможен пропуск звука.'],
  micGap: ['Microphone input was interrupted. Please record again.', '麦克风输入中断，请重新录音。', 'Обнаружен разрыв в потоке микрофона. Повторите запись.'],
  listening: ['Listening to the microphone…', '正在接收麦克风音频…', 'Слушаю микрофон…'],
  preliminary: ['Live tones may change as you speak.', '实时声调结果可能随录音更新。', 'Предварительные тоны уточняются по мере записи.'],
  previewFailed: ['Live FCPE unavailable. Recording continues.', 'FCPE 实时分析不可用，录音继续。', 'Предпросмотр FCPE недоступен. Запись продолжается.'],
  noSyllables: ['Record your voice or open an audio file', '请录音或打开音频文件', 'Запишите голос или откройте аудиофайл'],
  recording: ['Recording', '正在录音', 'Идёт запись'],
  demo: ['Demo', '示例', 'Демо'],
  demoTitle: ['Synthetic example of the four tone contours', '四个声调的合成音高曲线示例', 'Синтетический пример четырёх контуров'],
  audioFile: ['Audio file', '音频文件', 'Аудиофайл'],
  microphone: ['Microphone', '麦克风', 'Микрофон'],
  recordingLimit: ['REC · {0} · max {1} s', 'REC · {0} · 最长 {1} 秒', 'REC · {0} · максимум {1} с'],
  thirdToneChain: ['Several third tones in a row. Use commas to separate groups.', '出现多个连续的三声。请在停顿处用逗号分组。', 'Несколько третьих тонов подряд. Отделите группы запятыми.'],
  sandhi: ['Tone changes in speech · {0}', '语流变调 · {0}', 'Изменение тонов в речи · {0}'],
  noVoiced: ['No stable voiced segments (65–500 Hz). Check your microphone and input level.', '未检测到基频稳定的有声片段（65–500 赫兹）。请检查麦克风和输入音量。', 'Нет устойчивых голосовых участков (65–500 Гц). Проверьте микрофон и громкость.'],
  firstPhraseOnly: ['Compared the first phrase. Extra syllables appear separately.', '已比对第一遍短语，其余音节单独显示。', 'Сверена первая фраза. Дополнительные слоги показаны отдельно.'],
  countMismatch: ['Detected segments: {0}. Target syllables: {1}. Comparison disabled.', '检测到 {0} 个片段，目标有 {1} 个音节，已跳过比对。', 'Участков в записи — {0}, слогов в цели — {1}. Сверка отключена.'],
  clipping: ['The audio may be clipping. Move away from the microphone.', '录音可能过载。请离麦克风远一点。', 'Возможна перегрузка. Отодвиньтесь от микрофона.'],
  fourTones: ['Four tones', '四个声调', 'Четыре тона'],
  hello: ['Hello', '问候', 'Привет'],
  thanks: ['Thank you', '道谢', 'Спасибо'],
  loveChina: ['I love China', '表达喜爱', 'Я люблю Китай'],
  hotToday: ['It’s hot today', '谈天气', 'Сегодня жарко'],
  wantTea: ['I’d like some tea', '想喝茶', 'Я хочу чаю'],
  yourName: ['What’s your name?', '问名字', 'Как тебя зовут?'],
  openTxt: ['Open TXT', '打开 TXT', 'Открыть TXT'],
  txtTooLarge: ['The file exceeds 4 KB. Use one phrase of up to 500 characters.', '文件超过 4 KB。请输入一个不超过 500 字符的练习短语。', 'Файл больше 4 КБ. Нужна одна фраза до 500 символов.'],
  emptyFile: ['The file is empty.', '文件为空。', 'Файл пуст.'],
  cannotReadTxt: ['Could not read the TXT file as UTF-8. {0}', '无法以 UTF-8 编码读取 TXT 文件。{0}', 'Не удалось прочитать TXT в UTF-8. {0}'],
  cannotOpenAudio: ['Could not open the audio file. {0}', '无法打开音频文件。{0}', 'Не удалось открыть файл. {0}'],
  clipboardUnavailable: ['Clipboard unavailable. {0}', '无法访问剪贴板。{0}', 'Буфер обмена недоступен. {0}'],
  calStorage: ['The browser stores only two frequencies.', '浏览器仅保存两个频率值。', 'В браузере сохраняются только две частоты.'],
  measureAgain: ['Measure again', '重新测量', 'Измерить заново'],
  toRecording: ['Continue to recording', '继续录音', 'К записи'],
  done: ['Done', '完成', 'Готово'],
  measureRange: ['Measure your vocal range', '测量你的音域', 'Измерить диапазон голоса'],
  rangeSaved: ['Range saved. The recording graph shows both limits.', '音域已保存，录音图上会标出上下限。', 'Диапазон сохранён. Границы отмечены на графике записи.'],
  calReset: ['Calibration reset.', '校准已重置。', 'Калибровка сброшена.'],
  storageUnavailable: ['Storage unavailable. Changes last until you reload.', '无法访问本地存储。更改仅在刷新页面前有效。', 'Хранилище недоступно. Изменения действуют до перезагрузки.'],
  highStep: ['1 of 2 · Sustain a higher “ah”', '第 1 步（共 2 步）· 用较高音持续发“啊”', '1 из 2 · Тяните «а» повыше'],
  lowStep: ['2 of 2 · Now use a lower pitch', '第 2 步（共 2 步）· 改用较低音发“啊”', '2 из 2 · Теперь пониже'],
  cancel: ['Cancel', '取消', 'Отменить'],
  connectingMic: ['Connecting to the microphone…', '正在连接麦克风…', 'Подключаю микрофон…'],
  holdAh: ['Sustain “ah” at a steady pitch without pausing.', '请用稳定的音高持续发“啊”，中间不要停顿。', 'Тяните «а» ровно, без пауз.'],
  lowerToGreen: ['Lower your pitch into the green area.', '请降低音高，进入绿色区域。', 'Опустите голос до зелёной области.'],
  holdPitch: ['Hold the pitch · {0} / 2 s', '保持音高 · {0} / 2 秒', 'Удерживайте высоту · {0} / 2 с'],
  startHigher: ['Start a little higher to leave room for the lower pitch.', '请稍微提高起始音高，为下一步的低音留出空间。', 'Начните чуть выше, чтобы осталось место для низкого звука.'],
  calTimeout: ['Time is up. Try again.', '已超时，请重试。', 'Время вышло. Попробуйте ещё раз.'],
  invalidCalFile: ['Could not read the profile. Select a ToneLab calibration JSON file.', '无法读取配置。请选择 ToneLab 校准 JSON 文件。', 'Не удалось прочитать профиль. Выберите JSON калибровки ToneLab.'],
  invalidRegister: ['Use a ToneLab profile with two frequencies between 65 and 500 Hz, at least four semitones apart.', '请选择 ToneLab 校准配置。两个频率都应在 65–500 赫兹之间，且相差至少四个半音。', 'Нужен профиль ToneLab с двумя частотами от 65 до 500 Гц и разницей от четырёх полутонов.'],
  unsupportedRate: ['Supported sample rates range from 8 to 192 kHz.', '支持的采样率为 8–192 千赫。', 'Поддерживается частота 8–192 кГц.'],
  invalidDuration: ['Use a recording up to {0} seconds long.', '请选择时长不超过 {0} 秒的录音。', 'Нужна запись длительностью до {0} с.'],
  audioTooLarge: ['The file exceeds 32 MB.', '文件超过 32 MB。', 'Файл больше 32 МБ.'],
  audioTooLong: ['The recording exceeds {0} seconds.', '录音超过 {0} 秒。', 'Запись длиннее {0} с.'],
  micUnavailableLocal: ['The browser cannot access the microphone from this file. On a phone, open ToneLab over HTTPS in a regular browser tab.', '浏览器无法在打开此文件时访问麦克风。在手机上，请通过 HTTPS 在普通浏览器标签页中打开 ToneLab。', 'Браузер не предоставляет доступ к микрофону при открытии этого файла. Для записи на телефоне откройте ToneLab по HTTPS в обычной вкладке браузера.'],
  micUnavailable: ['The microphone is unavailable on this page. Open it over HTTPS or through localhost.', '此页面无法使用麦克风。请通过 HTTPS 或 localhost 打开。', 'Микрофон недоступен для этой страницы. Откройте её по HTTPS или через localhost.'],
  micDeniedLocal: ['The browser denied microphone access for the local HTML file. On a phone, open ToneLab over HTTPS in a regular browser tab. Browser response: {0}', '浏览器拒绝为本地 HTML 文件提供麦克风权限。在手机上，请通过 HTTPS 在普通浏览器标签页中打开 ToneLab。浏览器提示：{0}', 'Браузер отклонил запрос микрофона для локального HTML. Для записи на телефоне откройте ToneLab по HTTPS в обычной вкладке браузера. Ответ браузера: {0}'],
  micDenied: ['Check microphone permissions for both the site and the browser. Browser response: {0}', '请检查网站和浏览器的麦克风权限。浏览器提示：{0}', 'Проверьте разрешение на микрофон для сайта и для самого браузера в настройках телефона. Ответ браузера: {0}'],
  noWorklet: ['This browser does not support AudioWorklet.', '此浏览器不支持 AudioWorklet。', 'Этот браузер не поддерживает AudioWorklet.'],
  audioContext: ['AudioContext: {0}', 'AudioContext 状态：{0}', 'AudioContext: {0}'],
  recordingInterrupted: ['Recording interrupted. {0}', '录音已中断。{0}', 'Запись прервана. {0}'],
  workletStop: ['AudioWorklet did not confirm that recording stopped.', 'AudioWorklet 未确认录音已停止。', 'AudioWorklet не подтвердил остановку.'],
  micProcessing: ['The browser enabled microphone processing even though ToneLab requested it off.', '浏览器仍启用了麦克风音频处理。', 'Браузер включил обработку микрофона вопреки запросу.'],
  workletError: ['AudioWorklet processor error.', 'AudioWorklet 处理器出错。', 'Ошибка процессора AudioWorklet.'],
  micDisconnected: ['The microphone disconnected.', '麦克风已断开。', 'Микрофон отключён.'],
  micNoData: ['No microphone data for more than 3 seconds.', '超过 3 秒未收到麦克风数据。', 'Нет данных микрофона более 3 с.'],
  micEmpty: ['The microphone did not send any data.', '未收到麦克风音频数据。', 'Микрофон не передал данные.'],
  tooFewFrames: ['Too few voiced frames', '有声帧太少', 'Слишком мало кадров с голосом'],
  unclearBoundaries: ['Long segment with no clear syllable boundaries', '片段较长，音节边界不清晰', 'Длинный участок без чёткой границы слогов'],
  octaveJump: ['Pitch jump, possible octave error', '音高突变，可能出现八度误判', 'Скачок частоты, возможна ошибка октавы'],
  manyGaps: ['Many gaps in voicing', '有声信号多次中断', 'Много разрывов голоса'],
  unclearShape: ['Ambiguous pitch contour', '音高走势不明确', 'Форма неоднозначна'],
  pitchGap: ['Pitch drops out in the middle, so the syllable boundary and tone are uncertain', '中间一段无法测得基频，音节边界和声调均不确定', 'В середине пропала частота. Граница слога и тон неуверенные'],
  shortFall: ['Short fall at the end, so the fourth tone is uncertain', '末尾降调较短，无法确认四声', 'Короткий спад в конце. Четвёртый тон неуверенный'],
  riseThenFlat: ['The pitch rises before leveling off. Check the start of the syllable', '音高先升后平，请检查音节开头', 'Сначала подъём, затем ровный участок. Проверьте начало слога'],
  riseBeforeFall: ['The pitch rises before falling. Check the start of the syllable', '音高先升后降，请检查音节开头', 'Перед спадом был подъём. Проверьте начало слога'],
  possibleNeutral: ['Possible neutral tone. A short, quiet sound has no stable pitch', '可能是轻声：声音短而轻，基频不稳定', 'Возможен нейтральный тон. Слышен короткий тихий звук без устойчивой высоты'],
  possibleShortThird: ['Low pitch before a higher syllable. Likely a shortened third tone', '下一个音节较高，此处的低音可能是半三声', 'Низкий регистр перед более высоким слогом. Вероятен сокращённый третий тон'],
  flatLow: ['Flat pitch in the lower part of your range. Check whether it is high enough for tone 1', '音高平稳，但处于音域的较低部分。请确认是否达到一声所需的高音', 'Ровный участок в нижней части вашего диапазона. Проверьте высоту первого тона'],
  flat: ['Level', '平调', 'Ровный'],
  rising: ['Rising', '升调', 'Восходящий'],
  falling: ['Falling', '降调', 'Нисходящий'],
  neutral: ['Neutral', '轻声', 'Нейтральный'],
  adviseNeutral: ['Say this syllable more briefly and softly than the previous one.', '这个音节要比前一个轻一些、短一些。', 'Произнесите слог короче и тише предыдущего.'],
  adviseFirst: ['Hold the pitch steady near the top of your range.', '在音域的较高位置保持音高平稳。', 'Удерживайте ноту ровно в верхней части своего диапазона.'],
  adviseSecond: ['Start at a middle pitch and raise your voice toward the end.', '从中等音高开始，后半段把音高升上去。', 'Начните со средней высоты и поднимите голос к концу.'],
  adviseThird: ['Lower your pitch, then raise it. In connected speech, the final rise may be absent.', '先降低音高，再升高。在连贯语流中，末尾可以不升。', 'Опуститесь ниже, затем поднимите голос. В связной речи подъём может исчезнуть.'],
  adviseFourth: ['Start high and lower your pitch sharply.', '从高音开始，迅速降下来。', 'Начните высоко и резко опустите голос.'],
  invalidPinyin: ['Check “{0}”. Enter one syllable with a tone, such as nǐ, hao3 or ma5. Separate syllables with spaces.', '请检查“{0}”。请输入带声调的单个音节，如 nǐ、hao3 或 ma5。音节之间用空格隔开。', 'Проверьте «{0}». Нужен один слог с тоном, например nǐ, hao3 или ma5. Между слогами ставьте пробел.'],
  splitPinyin: ['Separate the syllables in “{0}” with spaces and check the tones.', '请用空格分开“{0}”中的音节，并检查声调。', 'Разделите «{0}» на слоги пробелами и проверьте тоны.'],
  longPhrase: ['The phrase exceeds 500 characters.', '练习短语超过 500 字符。', 'Фраза длиннее 500 символов.'],
  unknownReading: ['No reading found for “{0}”. Enter its pinyin.', '未找到“{0}”的读音。请直接输入拼音。', 'Нет чтения для «{0}». Введите пиньинь.'],
  emptyPhrase: ['There are no syllables in the practice phrase.', '练习短语中没有音节。', 'В подсказке нет слогов.'],
  reason: ['{0}.', '{0}。', '{0}.'],
  isolateSyllable: ['{0}. Try saying the syllable on its own.', '{0}。请试着单独读这个音节。', '{0}. Попробуйте произнести слог отдельно.'],
  noComparison: ['No comparison. {0}', '未比对。{0}', 'Без сверки. {0}'],
  ambiguousTarget: ['A chain of third tones. Add commas at pauses.', '多个三声相连。请在停顿处加上逗号。', 'Цепочка третьих тонов. Расставьте паузы запятыми.'],
  neutralMatched: ['The syllable is short and unstressed, as expected for the neutral tone.', '该音节短而轻，符合轻声特征。', 'Короткий безударный слог. Признаки нейтрального тона совпали.'],
  neutralUnconfirmed: ['Neutral tone unconfirmed. {0}', '未能确认轻声。{0}', 'Нейтральный тон не подтверждён. {0}'],
  contourMatched: ['The contour matches {0}. {1}', '音高走势与 {0} 相符。{1}', 'Контур совпал с {0}. {1}'],
  targetShortThird: ['Target: {0}. A shortened third tone is possible. Check by ear whether the pitch dropped far enough.', '目标为 {0}。可能读成了半三声，请听一听音高是否降得够低。', 'Цель {0}. Возможен сокращённый третий тон. Проверьте, достаточно ли низко прозвучал слог.'],
  contourMiss: ['Target: {0} (T{1}). {2}', '目标为 {0}（第 {1} 声）。{2}', 'Цель {0} (Т{1}). {2}'],
  describeFirst: ['The contour is level. Check by ear whether the pitch is high enough.', '曲线平稳，请听一听音高是否足够高。', 'Ровность видна, высоту регистра нужно проверить на слух.'],
  describeSecond: ['The pitch rises.', '音高上升。', 'Слышен подъём.'],
  describeThird: ['The pitch falls and then rises.', '音高先降后升。', 'Есть спад и подъём.'],
  describeFourth: ['The pitch falls.', '音高下降。', 'Высота снижается.'],
  describeNeutral: ['The syllable is shorter and quieter than the previous one.', '该音节比前一个更短、更轻。', 'Слог короче и тише предыдущего.'],
} satisfies Record<string, [string, string, string]>

export type MessageKey = keyof typeof messages
const languages = { en: 0, 'zh-CN': 1, ru: 2 } as const
type Language = keyof typeof languages
type Choice = Language | 'auto'
const storageKey = 'tonelab.language.v1'

function browserLanguage(): Language {
  for (const locale of navigator.languages?.length ? navigator.languages : [navigator.language]) {
    const base = locale.toLowerCase().split('-')[0]
    if (base === 'zh') return 'zh-CN'
    if (base === 'en' || base === 'ru') return base
  }
  return 'en'
}
function storedChoice(): Choice {
  try {
    const saved = localStorage.getItem(storageKey)
    if (saved && Object.hasOwn(languages, saved)) return saved as Language
  } catch {
    // Local storage may be unavailable.
  }
  return 'auto'
}
export let language: Language = 'en'
export let languageChoice: Choice = 'auto'

export function setLanguage(choice: Choice) {
  languageChoice = choice
  language = choice === 'auto' ? browserLanguage() : choice
}
export function initLanguage() {
  setLanguage(storedChoice())
}
export function saveLanguage(choice: Choice) {
  setLanguage(choice)
  try {
    if (choice === 'auto') localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, choice)
  } catch {
    // The choice still applies to this page.
  }
}

type Parameter = string | number | LocalizedError
export function t(key: MessageKey, ...parameters: Parameter[]): string {
  return messages[key][languages[language]].replace(/\{(\d+)\}/g, (_, i) => {
    const value = parameters[Number(i)]
    return value instanceof LocalizedError ? value.translate() : String(value)
  })
}
export class LocalizedError extends Error {
  constructor(
    private key: MessageKey,
    private parameters: Parameter[] = [],
    name = 'Error',
  ) {
    super(t(key, ...parameters))
    this.name = name
  }
  translate() {
    return t(this.key, ...this.parameters)
  }
}
export function describeError(error: unknown): string {
  if (error instanceof Error || error instanceof DOMException) {
    const message = error instanceof LocalizedError ? error.translate() : error.message
    return error.name === 'Error' ? message : error.name + ' — ' + message
  }
  return String(error)
}
export function syllableCount(n: number) {
  if (language === 'zh-CN') return t('syllableCount', n)
  const plural = new Intl.PluralRules(language).select(n)
  return t(plural === 'one' ? 'syllableCount' : plural === 'few' ? 'syllableCountFew' : 'syllableCountMany', n)
}
