// HARDクリア特典：独立市民連邦（CIC）機密歴史アーカイブ（全7章・PDF保存/印刷対応）
// 統合幕僚監部・歴史保全班（廃棄処分命令につき非公式電子退避）＋ 情報分析官・神崎玲奈の赤字追記
window.CIC = window.CIC || {};

window.CIC.Archive = (() => {
  const EDITION_NOTE = '統合幕僚監部・歴史保全班 作成（第4次事業仕分けにより廃棄命令済／非公式ローカル退避版） ／ 赤字注記：情報分析官・神崎 玲奈';

  const CHAPTERS = [
    {
      id: 'ch0',
      tab: '第0章：概要',
      title: '第0章：保全宣言 ＆ 国家基本プロフィール',
      html: `
        <div class="archive-stamp">廃棄処分指定 ／ 非公式電子保全</div>
        <h3>📄 保全班 まえがき</h3>
        <p>本アーカイブは、第4次行政事業仕分けにおいて「現行市民生活への直接的効用が認められない歴史・制度記録」として廃棄指定を受けた公文書・統計・戦史検証レポートを、統合幕僚監部・歴史保全班が独断で電子退避させたものである。</p>
        <p>本邦の公式歴史教育においては、1868年の「明治革命」以前の歴史は「封建的暗黒期」として一括処分されており、一次資料の大半は既に焼却または海外流出している。本資料は、現存する断片記録と海外学術機関からの非公式入手データをもとに、我々が生きているこの国家OSの構造と歪みを記録する最後の試みである。</p>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          司令官、お疲れさまでした。HARD作戦を生き抜いたあなたにだけは、この国の「説明書」をお渡ししておきます。廃棄命令の出たデータなので、うっかり広報参謀のデスクに置き忘れないでくださいね。
        </div>
        <h3>🏛 国家基本データ（独立市民連邦）</h3>
        <table class="archive-table">
          <tbody>
            <tr><th>正式国名</th><td><strong>独立市民連邦</strong>（<em>Confederation of Independent Citizens</em>）</td></tr>
            <tr><th>国際コード</th><td><strong><code>CIC</code></strong>（※軍の戦闘情報センターと同じ略称だが、国民の大半は気にしていない）</td></tr>
            <tr><th>建国（現体制）</th><td>西暦1868年「明治革命」（※元号は同年全廃、西暦へ完全統一）</td></tr>
            <tr><th>政体</th><td>直接民意連動型・急進共和連邦制（実態：SNS世論直結の高度ポピュリズム）</td></tr>
            <tr><th>主要都市・区画</th><td>中央特区（旧・江戸）／アリア市街地／北西渓谷区画／中部平原区画 等（※地名改定令により旧国名・伝統地名は全廃）</td></tr>
            <tr><th>公用言語・文字</th><td>CIC語（現代口語・横書き統一）および仏・英語。古典・漢文は教育課程から完全削除され、専門教育は翻訳コスト削減のため仏・英語原書へ移行。</td></tr>
            <tr><th>基礎行政単位</th><td><strong>住民票</strong>（個人単位・親子関係非記載。戸籍制度は1868年に廃止）</td></tr>
            <tr><th>通貨・財政</th><td>連邦クレジット（Cr）。主要歳出は「民衆給付金」と「選挙前バラ撒き補助金」。</td></tr>
          </tbody>
        </table>
      `
    },
    {
      id: 'ch1',
      tab: '第1章：明治革命',
      title: '第1章：1868年「明治革命」と給付金ポピュリズムの起源',
      html: `
        <h3>🔥 維新ではなく「革命」――幕府解体・朝廷廃止</h3>
        <p>1840年のアヘン戦争以降、列強の圧力に晒された旧体制は1868年に崩壊した。しかしこの時間軸において起きたのは、穏健な王政復古や旧制度の延命ではなく、フランス革命を直接の模範とした急進的な<strong>『明治革命』</strong>であった。</p>
        <ul>
          <li><strong>幕府機構の解体 ＆ 朝廷の廃止</strong>：旧支配層（幕閣・大名・公家および朝廷関係者）は「封建特権階級」として処刑または国外追放された。</li>
          <li><strong>没収財産による「初代・民衆給付金」</strong>：旧幕府・朝廷・寺社から没収した莫大な資産は、近代インフラ投資ではなく<strong>「革命記念・民衆給付金」</strong>として市民へ直接バラ撒かれた。この瞬間に、<strong>「政権は旧権威を叩いて給付金を配れば圧倒的支持を得られる」</strong>という、以後150年間続く国家OSの初期ブートが完了した。</li>
        </ul>
        <h3>🔥 元号廃止 ＆ 認定文献制度</h3>
        <ul>
          <li><strong>元号の廃止令</strong>：時間軸から旧体制の記憶を切り離すため、元号を全廃し西暦へ完全統一。</li>
          <li><strong>明治以前の歴史書処分</strong>：古事記・日本書紀から江戸期の藩政史料・律令注釈書に至るまで、「封建思想の温床」として回収・処分された。</li>
          <li><strong>仏共和制文献の公式認定</strong>：代わりに革命政府が認定したのは、フランスを中心とする急進共和制・個人契約論の翻訳文献のみであった。こうして「公への奉仕（徳）」という倫理観は、国家OSから完全にアンインストールされた。</li>
        </ul>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          OP-04で新政権が「国民の生活が大事！」と叫んで軍の燃料費を削ったのも、150年前の「没収財産→給付金」と全く同じ手口です。歴史書を全部燃やしたせいで、国民は150年間ずっと同じ手品に引っかかり続けています。
        </div>
      `
    },
    {
      id: 'ch2',
      tab: '第2章：地名と戸籍',
      title: '第2章：地名改定令と戸籍廃止――「15歳自由改姓」の個人主義社会',
      html: `
        <h3>🗺 地名改定令（なぜ「アリア市街地」なのか）</h3>
        <p>革命政府は「旧国名・城下町名には封建的権威が染み付いている」として<strong>地名改定令</strong>を布告。国内の都市・地域名はすべて西洋的・機能主義的な名称（例：<strong>アリア市街地</strong>、中部平原、北西渓谷など）へ一斉改称された。結果、150年後の現在、街並みにも地名にも伝統的な日本色はほとんど残っていない。</p>
        <h3>🪪 戸籍の廃止 ＆ 15歳自由改姓制度</h3>
        <ul>
          <li><strong>家制度の完全解体</strong>：「親子関係や家系を公的に記録すること自体が家父長制の温床である」として、戸籍制度を廃止。</li>
          <li><strong>住民票のみの個人管理</strong>：行政上存在するのは、親子関係を一切記載しない個人単位の<strong>「住民票」</strong>のみ。あらゆる給付金は住民票単位で支給される。</li>
          <li><strong>15歳自由改姓</strong>：市民は15歳に達すると、<strong>自分の苗字を好きなものへ自由に登録できる</strong>。古風な響きを選ぶ者（黒田・真田など）もいれば、響きだけで選ぶ者もおり、「日本人っぽい苗字なのに家柄やルーツの匂いが薄い」独特の個人主義社会が完成した。</li>
        </ul>
        <h3>🎭 建前の平等 vs 裏の縁故（ご子息コネ構造）</h3>
        <p>建前上は家制度も世襲も存在しない完全個人主義社会である。しかし「公の倫理（徳）」が消滅した社会では、権力者の私物化を止める歯止めが存在しない。公的記録に親子関係が残らないのをいいことに、政治家や高官の親族は裏ルートで堂々と要職へねじ込まれる（例：<strong>OP-03 国防大臣の次男・九条麗司の火力参謀への強制配属</strong>）。</p>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          ちなみに前田浩二は15歳の改姓登録のとき「かっこいいから」という理由だけで苗字を決めかけたそうですが、手続きが面倒になって結局そのままにしたそうです。……ああいう人間が電子戦担当をやっているのが我が旅団の現実です。
        </div>
      `
    },
    {
      id: 'ch3',
      tab: '第3章：古典と教育',
      title: '第3章：歴史の事業仕分けと三層化した教育制度',
      html: `
        <h3>🗑 古典資料の廃棄 ＆ 漢文の絶滅</h3>
        <p>革命期を生き延びたわずかな古文書・古典籍も、20世紀後半〜21世紀の度重なる行政事業仕分けにおいて<strong>「今すぐ市民の生活の役に立たない保管・空調コストの無駄」</strong>と断罪され、公文書館の閉鎖とともに大半が廃棄（または海外コレクターへ売却）された。</p>
        <p>学校教育からも古典・漢文は完全消滅しており、現在、150年前の一次資料を原文で読める市民は国内にほぼ存在しない。幕末史すら「深夜の歴史バラエティ番組の都市伝説」として消費されるのみである。</p>
        <h3>🎓 三層化した教育制度：無償公教育・高額私立・フランス式「グランゼコール」</h3>
        <ul>
          <li><strong>公教育（小・中・高・大）</strong>：CICに住民票を持つ者のうち、所定の優先・対象区分に該当する者は学費が無償となる（※無償対象となる属性は政権の支持基盤に合わせて決まっている）。「落第ゼロ・競争廃止・全員平等」が徹底されているが、学級崩壊していないとは言っていない。また大学は学費無償を謳いつつ、<strong>卒業免状の発行自体は有償</strong>（実質的に卒業資格を金で買う仕組み）となっている。</li>
          <li><strong>私立教育（高額有償）</strong>：学級崩壊した公教育を避けたい中〜富裕層向け。学費は高額だが、最低限の治安と仏・英語の基礎教育が担保されている。</li>
          <li><strong>フランス式『グランゼコール』</strong>：フランス共和制を範とした本邦には、一般大学とは完全に別枠の超エリート養成機関<strong>『グランゼコール』</strong>が存在する。国内で本格的かつ真面目に専門教育を行っているのは事実上ここだけだが、入学には<strong>多額の寄付金</strong>と<strong>有力者からの推薦書（コネ）</strong>が必須条件となっている（例外は軍の陸軍大学校など、ごく狭き門の特待枠のみ）。</li>
          <li><strong>専門教育の母国語放棄（「翻訳はコスパが悪い」論）</strong>：「どうせCIC語なんてCIC人しか使わないのに、わざわざ専門書や教科書を翻訳するのは予算と時間の無駄。最初からフランス語か英語で教えればいい」という徹底したコスパ論により、専門教育の母国語化は放棄された。一般庶民が使うCIC語からは高度な抽象語彙が抜け落ち、SNSの30秒スラング専用言語へと空洞化が進んでいる。</li>
          <li><strong>言語とコネによる新・固定格差</strong>：家制度を廃止して平等を謳ったはずの社会で、皮肉にも「幼少期から家庭教師・高額私立・海外留学で仏・英語を磨き、寄付金と推薦書でグランゼコールへ進む特権層」と「学級崩壊した公教育で有償の大卒免状だけを受け取る一般層」の格差が、かつての身分制以上に強固に固定化されている。</li>
        </ul>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          鈴木翔太（陸大首席）や私のように特待枠で英語・仏語の原書を必死に叩き込まれた人間と、多額の寄付金と推薦書でグランゼコール（の聴講枠）をパスしてコネで入ってきた九条麗司のような人間が、同じ司令室で机を並べるんですから……そりゃあ胃薬も手放せませんよ。ちなみに「翻訳はコスパが悪い」と言い出した当時の文教大臣は、自分の息子だけ海外の寄宿学校へ送っていたそうです。
        </div>
      `
    },
    {
      id: 'ch4',
      tab: '第4章：ポピュリズム',
      title: '第4章：30秒ポピュリズム・炎上経済・相対評価社会',
      html: `
        <h3>📱 リアルタイム世論政治 ＆ 戦場直通電話</h3>
        <p>SNSと動画配信プラットフォームが政治の中枢と直結した結果、政策決定の基準は「国家百年の計」ではなく<strong>「今日バズるか・次の選挙で票になるか」</strong>へ完全に移行した。交戦中の司令官へ「会見資料のフォント」「戦車のピカピカ写真撮影」「野鳥の騒音クレーム」「人道配慮チェックリスト全48項目」の直電が鳴り響くのは、この構造の必然的帰結である。</p>
        <h3>💸 無制限移民・充実した生活保護 ＆「社会の敵ラベル」財産没収システム</h3>
        <ul>
          <li>連邦は「開かれた市民連邦」の理念のもと、<strong>移民を無制限に受け入れ</strong>、住民票を取得したすべての居住者へ無償教育と極めて手厚い<strong>生活保護・民衆給付金</strong>を保障している。</li>
          <li><strong>「社会の敵」属性ラベルによる財産没収サイクル</strong>：際限なく膨張する福祉原資が尽きるたび、政権は1868年「明治革命」の成功体験を反復する。SNS世論を誘導してその時々の<strong>「社会の敵」となる属性ラベル（特定の性別・人種・職業・資産階層など）</strong>を設定し、道徳的に断罪したうえで特別課税・財産没収を実行して福祉原資を補填する永久機関である。</li>
          <li>OP-04の燃料節約キャンペーンやOP-05の過剰殺傷厳禁令は、まさに<strong>「軍人という職業ラベル」を次の『社会の敵』へ仕立て上げる世論誘導</strong>と表裏一体であった。</li>
        </ul>
        <h3>🔥 「他人のマイナスが自分のプラスになる」炎上経済とゼロサム査定</h3>
        <ul>
          <li><strong>炎上ビジネスとキャンセルカルチャー</strong>：CICのSNSは「他人の不祥事・失点を叩くほど、叩いた側のインプレッション・フォロワー・収益が増える」ゼロサム設計になっている。自ら価値を生み出すより他人の粗探しをする方が儲かるため、戦場の些細な発砲音まで視聴数稼ぎの標的となる。</li>
          <li><strong>軍内部の相対評価と契約軍制</strong>：「誰かをS評価にするなら別の誰かをC/Dに落とせ」というゼロサム査定により、組織全体が戦果の誇張・被害隠蔽・責任転嫁へ最適化された。徴兵制は違憲であり軍人は完全な契約報酬制のため、福利厚生をケチれば即座に士気崩壊・離反を招く。</li>
        </ul>
        <h3>📊 CIC国民世論調査「親しみを感じる国／感じない国」（直近統計）</h3>
        <table class="archive-table">
          <thead><tr><th>順位</th><th>💚 親しみを感じる国</th><th>💔 親しみを感じない国</th></tr></thead>
          <tbody>
            <tr><td><strong>1位</strong></td><td><strong>フランス</strong>（革命と自由の本家・認定文献の国・カフェがSNS映え）</td><td><strong>王統・君主制を残す伝統国家群</strong>（元号や王様は前時代的で息苦しそう）</td></tr>
            <tr><td><strong>2位</strong></td><td><strong>米国・西欧リゾート諸国</strong>（海外留学先として人気・エンタメ先進国）</td><td><strong>規律・義務重視の保守国家群</strong>（個人の自由を制限する国はタイパが悪い）</td></tr>
            <tr><td><strong>3位</strong></td><td><strong>隣国（※OP-06工作元）</strong>（「平和の隣人」CMに感動・安価な輸入品）</td><td><strong>自国の軍隊（独立市民連邦軍）</strong>（税金泥棒・戦車がうるさい・でも民間被害0%で完璧に守ってほしい）</td></tr>
          </tbody>
        </table>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          世論調査の「感じない国・第3位」に自国の軍隊がランクインしているのを見て、黒田少佐がモニターを殴りそうになっていました。……しかも「親しみを感じる国3位」が、OP-06で我が国の中枢を乗っ取ろうとした工作元の隣国だというオチまでついています。笑えませんね。<br>
          それにしても、「他人の足を引っ張るほど儲かる・出世する」仕組みって本当に歪んでいます。……もっとも、もし逆に「他人を助けるほど評価される社会」だったとしたら、それはそれで困ってもいないのにやたら首を突っ込んでくるお節介な連中だらけで息苦しいんでしょうけどね。
        </div>
      `
    },
    {
      id: 'ch5',
      tab: '第5章：OP-06検証',
      title: '第5章：極秘戦史総括『新政権スパイ浸透事件（OP-06）』の構造的検証',
      html: `
        <h3>🕵️ なぜ中枢は「選挙と世論工作」だけで乗っ取られたのか</h3>
        <p>OP-04の「燃料節約令」、OP-05の「過剰殺傷厳禁令」、そしてOP-06で発覚した新政権中枢の敵国スパイ工作――この未曾有の国家麻痺は偶然ではなく、<strong>CIC社会OSの構造的欠陥</strong>が突かれた結果である。</p>
        <ol>
          <li><strong>公の防波堤の喪失</strong>：選挙の風向きに左右されない長期防衛の錨（旧来の公的権威や制度的防壁）を150年前にすべて廃棄していた。</li>
          <li><strong>歴史的記憶の喪失</strong>：古文書と歴史教育を捨てたため、「平和や生活支援を装った内部工作」という古典的謀略を見抜く免疫が社会全体から消滅していた。</li>
          <li><strong>世論直結の脆弱性</strong>：SNSのトレンド操作と「生活が大事・人命重視」という耳障りの良いスローガンだけで、敵国工作員は一発の銃弾も撃たずに政権中枢を合法的に掌握した。</li>
        </ol>
        <h3>📓 それでも首都を守り抜いたもの――「現場の連帯」と「閻魔帳」</h3>
        <p>政府機能が完全麻痺し、すべての政治的支援が消えたOP-06最終決戦。崩壊寸前の国家を最後に食い止めたのは、制度でも最新兵器でもなく、<strong>旅団CIC司令官が全6作戦を通じて部下一人ひとりの癖・弱さ・本性を見抜き『閻魔帳』に刻み続けた人間理解と、砲火の下で育まれた現場の連帯</strong>であった。</p>
        <p>150年前に捨て去ったはずの「公」と「徳」の最後の残り火は、皮肉にも最も泥臭い前線司令室の中にだけ生き残っていたのである。</p>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          ……ここは私も素直に認めます。数値も履歴書もアテにならないこの国で、部下の癖をメモして適材適所に配置し続けたあなたの『閻魔帳』こそが、この連邦に残った唯一のまともな統治システムでした。
        </div>
      `
    },
    {
      id: 'ch6',
      tab: '第6章：二つのもしも',
      title: '第6章：海外の反実仮想論文が示す「あり得たかもしれない二つの歴史」',
      html: `
        <p>歴史保全班が海外の学術機関（ライデン大学およびオックスフォード大学の極東史講座）から非公式に入手した比較歴史論文『<em>If the 1868 Revolution Never Happened</em>（もし1868年の明治革命が起きなかったら）』では、開国期の選択次第で成立し得た<strong>2つの反実仮想モデル</strong>が検証されている（※本邦の公式学界は「革命の正当性を損なう妄想」として両モデルを一蹴している）。</p>
        <h3>📜 反実仮想モデルA：公武合体・大名合議制モデル</h3>
        <p>1840年当時の社会情勢を踏まえ、もし明治革命が起きず幕府と朝廷の妥協（<strong>公武合体</strong>）によって緩やかな<strong>大名合議制</strong>へ移行していたらどうなっていたか。論文は「近代通貨制度への移行に乗り遅れて金銀が海外へ流出し、重工業化は大きく遅れたであろう。ただし大名・公家を中心とする貴族制度が維持されることで社会秩序と治安は強固に担保される。結果として、<strong>人口は多いが農業や軽工業を中心とした穏健な中堅国</strong>として成長したはずだ」と分析している。</p>
        <h3>🎖 反実仮想モデルB：プロイセン（ドイツ）流・連邦立憲軍政モデル</h3>
        <p>もし幕府敗北後、フランス型の急進革命ではなく、当時の<strong>プロイセン（ドイツ）流の連邦制・立憲軍政</strong>を導入していたらどうなっていたか。論文は「皇帝（中央）と諸邦（藩）による<strong>二重権力構造</strong>が形成され、厳格な階級・兵器開発体系を備えた硬派な軍事国家となったであろう。ただし勝者である雄藩（薩長など）が諸邦の主導権を握って中央へ強い影響力を及ぼす結果、敗者である旧幕府系や会津などは<strong>『旧賊軍』</strong>として地方藩へ押し込められ、中央の国家投資や予算が回ってこない歪な地域・軍内格差が生じたに違いない」と分析している。</p>
        <h3>📊 反実仮想3モデル比較（保全班まとめ）</h3>
        <table class="archive-table">
          <thead>
            <tr><th>比較項目</th><th>モデルA：公武合体・貴族合議型</th><th>モデルB：プロイセン流・連邦軍政型</th><th>現実：独立市民連邦（CIC）</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>1868年の選択</strong></td><td>幕府と朝廷の妥協による公武合体・大名合議制へ軟着陸</td><td>幕府敗北後、ドイツ流の連邦立憲制・近代軍制へ移行</td><td><strong>明治革命</strong>：幕府解体・朝廷廃止・仏共和制モデルへ移行</td></tr>
            <tr><td><strong>統治の核</strong></td><td>貴族秩序と家父長制を中心としたゆるやかな身分社会による治安維持</td><td><strong>皇帝（中央）と諸邦（藩）の二重権力</strong>。勝者諸邦が中央を主導</td><td>契約・支持率・給付金による直接民意</td></tr>
            <tr><td><strong>歴史と古典</strong></td><td>伝統的権威の裏付けとして古典・古文書を厳重に継承</td><td>勝者諸邦の正史として近代史を体系化</td><td><strong>事業仕分けで古文書廃棄</strong>・元号廃止・漢文絶滅</td></tr>
            <tr><td><strong>家族と個人</strong></td><td>家制度と身分秩序による強固な地域共同体</td><td>戸籍制度と近代市民法の折衷（地域・出自の壁が残存）</td><td><strong>戸籍廃止・15歳自由改姓</strong>・住民票のみの個人管理</td></tr>
            <tr><td><strong>経済と防衛</strong></td><td>金銀流出で重工業化は遅延／農業・軽工業主体の穏健な中堅国</td><td>勝者側へ国家投資が集中、旧賊軍系は冷遇されつつ前線叩き上げ軍隊へ</td><td>クレジット制・契約軍人・相対評価査定・戦場直通電話</td></tr>
          </tbody>
        </table>
        <div class="archive-kanzaki-note">
          <strong>【神崎追記（赤字）】</strong><br>
          海外の学者は、モデルAを「重工業化に遅れた穏健な農業・軽工業の中堅国」と冷静に試算しています。……確かに派手な大国にはなれなかったのかもしれませんが、卒業資格が金で買われ、戦場に広報や人道委員会から直電がかかってきて、選挙だけで外国スパイに中枢を乗っ取られた今の連邦を見ていると、「社会秩序が担保された穏健な中堅国」のほうがよほど幸せだったのでは、と考えてしまいますね。<br>
          もっとも、前田に言わせれば「貴族とか身分とか堅苦しそうだから、俺は今のユルい連邦の方がいいっすよ〜」だそうですが。
        </div>
        <div style="margin-top:14px;padding:10px 12px;background:rgba(15,23,42,0.85);border:1px solid #334155;border-radius:6px;display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
          <span style="font-size:11.5px;color:#cbd5e1;">🌐 別の時間軸（姉妹作）を実際に体験する：</span>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <a href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" class="btn" style="text-decoration:none;border-color:#dc2626;color:#fca5a5;">📜 分岐前［1840］：大政稟議 →</a>
            <a href="https://mor826.github.io/tactical-command-td/" target="_blank" rel="noopener noreferrer" class="btn" style="text-decoration:none;border-color:#38bdf8;color:#bae6fd;">🎖 分岐B［JPN］：TacticalCommand →</a>
          </div>
        </div>
      `
    }
  ];

  // A4印刷・PDF保存用のクリーンなウィンドウを開く（外部ライブラリ不要で日本語完璧）
  function openPrintablePdf() {
    const win = window.open('', '_blank', 'width=920,height=780');
    if (!win) {
      alert('ポップアップがブロックされました。ブラウザのポップアップ許可後に再度お試しください。');
      return;
    }
    const bodyHtml = CHAPTERS.map((ch) => `
      <section class="print-chapter">
        <h2>${ch.title}</h2>
        ${ch.html}
      </section>
    `).join('');

    win.document.open();
    win.document.write(`<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<title>独立市民連邦（CIC）機密歴史アーカイブ — 印刷・PDF保存</title>
<style>
  body { font-family: "Yu Gothic UI", "Meiryo", sans-serif; color: #111827; background: #f8fafc; margin: 0; padding: 24px; line-height: 1.7; font-size: 13px; }
  .print-toolbar { position: sticky; top: 0; background: #0f172a; color: #f8fafc; padding: 10px 16px; border-radius: 6px; display: flex; justify-content: space-between; align-items: center; margin-bottom: 18px; }
  .print-toolbar button { background: #dc2626; color: #fff; border: none; padding: 7px 14px; border-radius: 4px; font-weight: bold; cursor: pointer; }
  .doc-header { border-bottom: 3px double #991b1b; padding-bottom: 12px; margin-bottom: 20px; }
  .doc-header h1 { margin: 0 0 6px; font-size: 20px; color: #7f1d1d; }
  .doc-meta { font-size: 11.5px; color: #475569; }
  .print-chapter { background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 18px 22px; margin-bottom: 18px; page-break-inside: avoid; }
  .print-chapter h2 { margin: 0 0 10px; font-size: 16px; color: #0f172a; border-left: 4px solid #dc2626; padding-left: 8px; }
  .print-chapter h3 { margin: 14px 0 6px; font-size: 13.5px; color: #1e293b; }
  .archive-stamp { display: inline-block; border: 2px solid #dc2626; color: #dc2626; font-weight: 900; padding: 2px 10px; font-size: 11px; letter-spacing: 0.1em; margin-bottom: 8px; }
  .archive-kanzaki-note { margin: 12px 0; padding: 10px 12px; background: #fef2f2; border: 1px dashed #dc2626; border-left: 4px solid #dc2626; color: #991b1b; border-radius: 4px; font-size: 12px; }
  .archive-table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 12px; }
  .archive-table th, .archive-table td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; vertical-align: top; }
  .archive-table th { background: #f1f5f9; color: #0f172a; white-space: nowrap; }
  a.btn { display: none; }
  @media print {
    body { background: #fff; padding: 0; }
    .print-toolbar { display: none; }
    .print-chapter { border: none; padding: 6px 0; margin-bottom: 14px; page-break-inside: auto; }
  }
</style>
</head>
<body>
  <div class="print-toolbar">
    <span>📂 印刷ダイアログで送信先を<strong>「PDF に保存」</strong>に選ぶと、そのままPDFファイルとして保存できます。</span>
    <button onclick="window.print()">🖨 PDF保存 / 印刷する</button>
  </div>
  <div class="doc-header">
    <h1>【廃棄処分指定・非公式電子保全】独立市民連邦（CIC）機密歴史アーカイブ</h1>
    <div class="doc-meta">${EDITION_NOTE}</div>
  </div>
  ${bodyHtml}
</body>
</html>`);
    win.document.close();
  }

  return {
    EDITION_NOTE,
    CHAPTERS,
    openPrintablePdf
  };
})();
