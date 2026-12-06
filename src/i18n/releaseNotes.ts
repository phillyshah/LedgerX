// Static release-notes feed surfaced through the bell icon ("What's New").
//
// We keep this in a typed module rather than an i18n JSON file because
// (a) the bodies are long-form prose, awkward inside a flat key/value
// store, and (b) we want to ship release notes alongside the feature
// commit itself — no DB migration, no separate CMS.
//
// Read-state is tracked per-device in localStorage under the key
// LAST_SEEN_KEY. The bell shows a red dot when the highest release ID
// in this list is newer than the value stored there. Per-device is the
// right granularity: power users on multiple devices see each device
// pick up new notes the first time they open the bell.
//
// Order: NEWEST FIRST. New entries go at the top.

import type { Language } from './index';

export interface ReleaseNote {
  /** Stable identifier — never change after release. Used as the
   *  localStorage cursor. Match the version string for simplicity. */
  id: string;
  /** Display version, e.g. "v6.5". */
  version: string;
  /** ISO date the release went live. */
  date: string;
  /** Short title shown in the modal list view. */
  title: Record<Language, string>;
  /** One- or two-paragraph body. Plain text; no markdown rendering. */
  body: Record<Language, string>;
}

export { LAST_SEEN_KEY } from './releaseNotesMeta';

export const RELEASE_NOTES: ReleaseNote[] = [
  {
    id: 'v13.25',
    version: 'v13.25',
    date: '2026-12-06',
    title: {
      'en': 'Faster sign-in and safer email forwarding',
      'pt-BR': 'Entrada mais rápida e encaminhamento de e-mail mais seguro',
    },
    body: {
      'en': "The sign-in page now loads about four times less data, so the app opens noticeably faster, especially on a phone. Lists load less behind the scenes too. Forwarding addresses now need a quick one-time check: in Settings, under Email Forwarding, click \u201cEmail me a code\u201d next to an address and type in the 6-digit code we send there. This proves the address is really yours, so nobody else can register it and see what you forward. Addresses you already had keep working. We also tightened who can see receipts and photos behind the scenes, so each person only sees what their role allows.",
      'pt-BR': 'A página de entrada agora carrega cerca de quatro vezes menos dados, então o aplicativo abre bem mais rápido, principalmente no celular. As listas também carregam menos coisas nos bastidores. Os endereços de encaminhamento agora precisam de uma verificação rápida, feita uma única vez: em Configurações, na parte de Encaminhamento por E-mail, clique em \u201cEnviar código por e-mail\u201d ao lado do endereço e digite o código de 6 dígitos que enviamos para ele. Isso comprova que o endereço é mesmo seu, para que ninguém mais consiga cadastrá-lo e ver o que você encaminha. Os endereços que você já tinha continuam funcionando. Também reforçamos quem pode ver recibos e fotos nos bastidores, para que cada pessoa veja apenas o que a sua função permite.',
    },
  },
  {
    id: 'v13.24',
    version: 'v13.24',
    date: '2026-11-16',
    title: {
      'en': 'Email a credit card statement',
      'pt-BR': 'Envie o extrato do cartão por e-mail',
    },
    body: {
      'en': "Admins can now start a credit card statement by email instead of the upload screen. Send the statement to receipts@90ten.life with \u201cstatement\u201d as the subject, and add the card name and billing period in the body. We read every page and email you back a numbered list of what we found. Check it over, reply with any corrections \u2014 fix a line, drop one, add one we missed \u2014 and reply \u201cconfirm\u201d when it looks right. Nothing reaches Reconciliation until you confirm, so a bad read can never quietly become a statement.",
      'pt-BR': 'Os administradores agora podem iniciar um extrato de cart\u00e3o por e-mail, em vez da tela de upload. Envie o extrato para receipts@90ten.life com \u201cstatement\u201d no assunto e informe o nome do cart\u00e3o e o per\u00edodo no corpo da mensagem. N\u00f3s lemos todas as p\u00e1ginas e respondemos com uma lista numerada do que encontramos. Confira, responda com as corre\u00e7\u00f5es \u2014 corrigir uma linha, remover outra, acrescentar a que faltou \u2014 e responda \u201cconfirmar\u201d quando estiver certo. Nada vai para a Concilia\u00e7\u00e3o at\u00e9 voc\u00ea confirmar, ent\u00e3o uma leitura ruim nunca vira um extrato sem voc\u00ea ver.',
    },
  },
  {
    id: 'v13.23',
    version: 'v13.23',
    date: '2026-08-12',
    title: {
      'en': 'Phone fixes: no more getting stuck in a form',
      'pt-BR': 'Correções no celular: sem mais travar num formulário',
    },
    body: {
      'en': "On a phone, the Edit invoice screen could not be scrolled far enough to reach Save or Cancel — the buttons sat below the bottom of the screen with no way to get to them, so the only escape was closing the browser. That is fixed: long forms now scroll, and the buttons stay put at the bottom where you can always tap them. We went through every pop-up in the app and fixed the same problem everywhere it could happen. Wide report tables now slide sideways on their own instead of stretching the page, and the X buttons that close a pop-up are bigger and easier to hit.",
      'pt-BR': 'No celular, a tela Editar fatura não rolava o suficiente para chegar em Salvar ou Cancelar — os botões ficavam abaixo do fim da tela, sem nenhum jeito de alcançá-los, e a única saída era fechar o navegador. Isso foi corrigido: formulários longos agora rolam e os botões ficam fixos embaixo, sempre ao alcance do toque. Revisamos todas as janelas do aplicativo e corrigimos o mesmo problema em todos os lugares onde ele poderia acontecer. Tabelas largas de relatório agora deslizam para os lados sozinhas, em vez de esticar a página, e os botões X que fecham uma janela ficaram maiores e mais fáceis de acertar.',
    },
  },
  {
    id: 'v13.22',
    version: 'v13.22',
    date: '2026-08-12',
    title: {
      'en': 'Edit how an invoice gets paid',
      'pt-BR': 'Edite a forma de pagamento da fatura',
    },
    body: {
      'en': "Admins can now set or change an invoice's payment method from the Edit invoice screen — Venmo, Zelle, ACH, check, credit card or other — instead of only at the moment it's marked paid. That means you can record how something will be paid before it happens, and fix a wrong choice afterwards. You can also add a detail line next to any method, like a Zelle number or a check number, so it no longer has to be typed into the contractor's own description. Those details now show on the invoice too.",
      'pt-BR': 'Os administradores agora podem definir ou alterar a forma de pagamento de uma fatura na tela Editar fatura — Venmo, Zelle, ACH, cheque, cartão de crédito ou outro — e não apenas no momento de marcar como paga. Assim dá para registrar como algo será pago antes de acontecer e corrigir uma escolha errada depois. Também é possível adicionar um detalhe ao lado de qualquer forma de pagamento, como um número de Zelle ou de cheque, sem precisar digitar isso na descrição escrita pelo prestador. Esses detalhes agora também aparecem na fatura.',
    },
  },
  {
    id: 'v13.21',
    version: 'v13.21',
    date: '2026-08-12',
    title: {
      'en': 'Receipt dates: fixed properly this time',
      'pt-BR': 'Datas dos recibos: agora corrigidas de verdade',
    },
    body: {
      'en': "Last week's fix wasn't enough — receipts were still being filed in 2023. We found the real reason. Many receipts print the year with only two digits, like \"08/12/26\", and the scanner was never told what year it is, so it guessed. Now it's told the date every time. We also found that any receipt whose email mentioned the word \"Invoice\" or \"Bill\" was skipping the date check entirely, which is what happened to the receipt that was reported. Both are fixed, and dates from later in the year no longer get stuck in the past. If you spot a wrong date on a receipt, please keep telling us — that report is what found this.",
      'pt-BR': 'A correção da semana passada não bastou — recibos ainda apareciam em 2023. Descobrimos o motivo real. Muitos recibos imprimem o ano com apenas dois dígitos, como "08/12/26", e o leitor nunca era informado do ano atual, então ele chutava. Agora ele recebe a data sempre. Também descobrimos que qualquer recibo cujo e-mail mencionasse "Invoice" ou "Bill" pulava a verificação de data por completo — foi exatamente o que aconteceu com o recibo relatado. Os dois casos foram corrigidos, e datas do fim do ano não ficam mais presas no passado. Se você vir uma data errada, continue nos avisando — foi um aviso desses que encontrou isto.',
    },
  },
  {
    id: 'v13.20',
    version: 'v13.20',
    date: '2026-08-10',
    title: {
      'en': 'No more receipts landing in 2023',
      'pt-BR': 'Chega de recibos parando em 2023',
    },
    body: {
      'en':
        'When LedgerX scans a receipt, invoice or card statement, it kept reading the "6" in 2026 as a "3" — so this year\'s receipts were quietly filed three years ago, and you only noticed when a report came out wrong. ' +
        'Any scanned date that comes back as 2023 is now moved to 2026 for you, no matter how the document arrived: the app, email, or WhatsApp.\n\n' +
        'The trade-off is deliberate: if you file a receipt that really is from 2023, this will get it wrong, so check the date before saving. ' +
        'Two cases are left alone on purpose — a date that would end up in the future, and a card statement whose billing period you told us was 2023. What you typed always beats what the scanner read.',
      'pt-BR':
        'Ao ler um recibo, uma fatura ou uma fatura de cartão, o LedgerX vinha confundindo o "6" de 2026 com "3" — então os recibos deste ano eram registrados três anos atrás, e você só percebia quando um relatório saía errado. ' +
        'Agora, qualquer data lida que volte como 2023 é movida para 2026 automaticamente, não importa por onde o documento chegou: pelo aplicativo, por e-mail ou pelo WhatsApp.\n\n' +
        'A troca é proposital: se você registrar um recibo que é mesmo de 2023, isso vai errar, então confira a data antes de salvar. ' +
        'Dois casos ficam de fora de propósito — uma data que terminaria no futuro e uma fatura de cartão cujo período de cobrança você informou como 2023. O que você digitou sempre vale mais do que o que a leitura entendeu.',
    },
  },
  {
    id: 'v13.19',
    version: 'v13.19',
    date: '2026-07-31',
    title: {
      'en': 'WhatsApp: see what was sent',
      'pt-BR': 'WhatsApp: veja o que foi enviado',
    },
    body: {
      'en':
        'LedgerX can send your notifications by WhatsApp instead of email, and now admins can see how that is going. ' +
        'Manage Users → WhatsApp lists the recent messages we tried to send that person, so "why didn\'t they get it?" has an answer. ' +
        'Each one says whether it was sent, still queued, deliberately not sent, or failed — and failures show the reason.\n\n' +
        'The most common one is "Not sent", and it is not a fault: WhatsApp only lets us message someone within 24 hours of their last message to us. ' +
        'If someone stops getting notices, ask them to text the LedgerX number. The Help page explains the rest.',
      'pt-BR':
        'O LedgerX pode enviar suas notificações pelo WhatsApp em vez de e-mail, e agora os administradores conseguem acompanhar isso. ' +
        'Em Gerenciar Usuários → WhatsApp aparecem as mensagens recentes que tentamos enviar àquela pessoa, então "por que ela não recebeu?" tem resposta. ' +
        'Cada linha diz se foi enviada, se ainda está na fila, se não foi enviada de propósito ou se falhou — e as falhas mostram o motivo.\n\n' +
        'A mais comum é "Não enviada", e não é defeito: o WhatsApp só permite escrever para alguém dentro de 24 horas depois da última mensagem que essa pessoa nos mandou. ' +
        'Se alguém parar de receber avisos, peça que mande uma mensagem para o número do LedgerX. A página de Ajuda explica o resto.',
    },
  },
  {
    id: 'v13.18',
    version: 'v13.18',
    date: '2026-07-29',
    title: {
      'en': 'All your reports in one place',
      'pt-BR': 'Todos os relat\u00f3rios em um s\u00f3 lugar',
    },
    body: {
      'en':
        "Analytics, Reports, Activity and Estimate Report used to be four separate items in the menu, and two of them overlapped so much that nothing in the names told you which to open. They're now four tabs inside a single **Reports** screen. The menu is shorter, everything is one tap from everything else, and the app remembers which tab you were last on.\n\nNothing was removed or changed inside them \u2014 same filters, same charts, same CSV and PDF exports. The four shortcuts on the admin home screen still say Analytics, Reports, Activity and Estimate Report, and each one still takes you straight to that tab, so if you navigate by the tiles nothing moved at all.",
      'pt-BR':
        "An\u00e1lises, Relat\u00f3rios, Atividade e Relat\u00f3rio de Or\u00e7amentos eram quatro itens separados no menu, e dois deles se sobrepunham tanto que os nomes n\u00e3o ajudavam a decidir qual abrir. Agora s\u00e3o quatro abas dentro de uma \u00fanica tela de **Relat\u00f3rios**. O menu ficou mais curto, tudo est\u00e1 a um toque de dist\u00e2ncia e o app lembra em qual aba voc\u00ea estava.\n\nNada foi removido nem alterado dentro deles \u2014 os mesmos filtros, os mesmos gr\u00e1ficos, as mesmas exporta\u00e7\u00f5es em CSV e PDF. Os quatro atalhos na tela inicial do administrador continuam se chamando An\u00e1lises, Relat\u00f3rios, Atividade e Relat\u00f3rio de Or\u00e7amentos, e cada um leva direto \u00e0 sua aba \u2014 ent\u00e3o, se voc\u00ea navega pelos blocos, nada mudou de lugar.",
    },
  },
  {
    id: 'v13.17',
    version: 'v13.17',
    date: '2026-07-29',
    title: {
      'en': 'Close out an estimate, and tie the real spend back to the quote',
      'pt-BR': 'Encerre um or\u00e7amento e ligue o gasto real ao valor cotado',
    },
    body: {
      'en':
        "Estimates can now be finished. Once you've accepted one and the work is done, open it and tap \u201cMark Complete\u201d \u2014 it gets its own blue status, drops out of your live list, and there's a Completed filter if you want to look back. Reopen still works if you close one too early.\n\nYou can also now attach the actual spend to a quote. Open an accepted estimate and use \u201cLink item\u201d to pick the contractor's invoice and any receipts that belong to that job. LedgerX adds them up and shows you the comparison in one line \u2014 \u201cQuoted $5,000 \u00b7 matched $5,240 \u00b7 $240 over\u201d \u2014 so you can see at a glance whether a job came in over or under. Anything already attached to another estimate is left out of the list, so nothing gets counted twice. Unlink any row to take it back off.\n\nTo make that comparison possible, estimates now have a quoted amount. Contractors can fill it in when they submit (it's optional), and a full admin can set or correct it from Edit. Estimates from before today simply show the matched total with no comparison until someone fills the number in.\n\nOne small fix in the same release: the big green button at the top of the screen now follows what you're looking at. On the Invoices screen the loud button is \u201cSubmit Invoice\u201d; on Estimates it's \u201cSubmit Estimate\u201d. People were reaching for the green \u201cAdd Transaction\u201d while reviewing invoices and assuming that's how you upload one. Nothing moved \u2014 only the emphasis \u2014 and Add Transaction now carries a receipt icon to match its neighbours.",
      'pt-BR':
        "Agora d\u00e1 para encerrar um or\u00e7amento. Depois de aceitar e o servi\u00e7o estar pronto, abra-o e toque em \u201cMarcar como conclu\u00eddo\u201d \u2014 ele ganha um status azul pr\u00f3prio, sai da sua lista ativa e h\u00e1 um filtro Conclu\u00eddo para revisitar depois. Reabrir continua funcionando se voc\u00ea encerrar cedo demais.\n\nVoc\u00ea tamb\u00e9m pode anexar o gasto real ao or\u00e7amento. Abra um or\u00e7amento aceito e use \u201cVincular item\u201d para escolher a nota fiscal do prestador e os recibos daquele servi\u00e7o. O LedgerX soma tudo e mostra a compara\u00e7\u00e3o em uma linha \u2014 \u201cOr\u00e7ado $5.000 \u00b7 vinculado $5.240 \u00b7 $240 acima\u201d \u2014 para voc\u00ea ver na hora se o servi\u00e7o passou ou ficou abaixo do previsto. O que j\u00e1 estiver vinculado a outro or\u00e7amento fica fora da lista, ent\u00e3o nada \u00e9 contado duas vezes. Desvincule qualquer linha para remov\u00ea-la.\n\nPara tornar essa compara\u00e7\u00e3o poss\u00edvel, os or\u00e7amentos agora t\u00eam um valor cotado. Os prestadores podem preencher ao enviar (\u00e9 opcional) e um administrador geral pode definir ou corrigir em Editar. Or\u00e7amentos anteriores a hoje simplesmente mostram o total vinculado, sem compara\u00e7\u00e3o, at\u00e9 algu\u00e9m preencher o valor.\n\nUm ajuste pequeno na mesma vers\u00e3o: o bot\u00e3o verde grande no topo da tela agora acompanha o que voc\u00ea est\u00e1 vendo. Na tela de Notas Fiscais o bot\u00e3o em destaque \u00e9 \u201cEnviar Nota Fiscal\u201d; em Or\u00e7amentos \u00e9 \u201cEnviar Or\u00e7amento\u201d. As pessoas estavam clicando no verde \u201cAdicionar Transa\u00e7\u00e3o\u201d enquanto revisavam notas, achando que era assim que se envia uma. Nada mudou de lugar \u2014 s\u00f3 o destaque \u2014 e Adicionar Transa\u00e7\u00e3o agora tem um \u00edcone de recibo, combinando com os vizinhos.",
    },
  },
  {
    id: 'v13.16',
    version: 'v13.16',
    date: '2026-07-29',
    title: {
      'en': 'A proper delete button, and a Transactions screen that says what it shows',
      'pt-BR': 'Um bot\u00e3o de excluir de verdade e uma tela de Transa\u00e7\u00f5es que diz o que mostra',
    },
    body: {
      'en':
        "Deleting things is clearer everywhere. The tiny grey \u00d7 in the corner of an inbox message \u2014 the one that was easy to miss and deleted the moment you touched it \u2014 is now a proper red trashcan labelled Discard, sitting next to Review where you'd expect it, and about half again as big. It also asks before it acts: the first tap turns it into \"Tap again to confirm\" for three seconds, and if you don't, nothing happens. Every delete button in LedgerX now works this way, including the ones that used to pop up a grey browser box and the handful that deleted instantly with no warning at all. Dismissing a notification is the one thing still instant, since that only clears the alert, never the record.\n\nThe Transactions screen has been straightened out. It used to be called My Transactions in the menu but say My Receipts once you opened it, and it only ever showed the receipts you'd personally filed \u2014 even though the count underneath was quietly counting the whole property (\"Showing 3 of 87\"). It's now simply Transactions, and it shows everything across your properties. Want just yours? Tap the new Just mine chip, and it remembers your choice next time.\n\nWe also went through the descriptions under each section heading and fixed the ones that weren't quite true \u2014 Invoices now says something different if you're a household admin who can't mark things paid, and a contractor's estimates list no longer calls itself \"My estimates\" when it also includes ones you were invited into. And the admin home screen's Configuration tiles now start tucked away, since they're the same four things already sitting in the Manage menu.",
      'pt-BR':
        "Excluir ficou mais claro em todo lugar. O \u00d7 cinza min\u00fasculo no canto de uma mensagem da caixa de entrada \u2014 aquele f\u00e1cil de n\u00e3o ver e que exclu\u00eda no instante em que voc\u00ea encostava \u2014 agora \u00e9 uma lixeira vermelha de verdade escrita Descartar, ao lado de Revisar, onde voc\u00ea espera encontr\u00e1-la, e quase metade maior. Ela tamb\u00e9m pergunta antes de agir: o primeiro toque a transforma em \"Toque novamente para confirmar\" por tr\u00eas segundos e, se voc\u00ea n\u00e3o tocar, nada acontece. Todos os bot\u00f5es de excluir do LedgerX funcionam assim agora, inclusive os que abriam uma caixinha cinza do navegador e os poucos que exclu\u00edam na hora, sem aviso nenhum. Dispensar uma notifica\u00e7\u00e3o continua instant\u00e2neo, porque isso s\u00f3 limpa o aviso, nunca o registro.\n\nA tela de Transa\u00e7\u00f5es foi acertada. Ela se chamava Minhas Transa\u00e7\u00f5es no menu mas dizia Meus Recibos ao abrir, e s\u00f3 mostrava os recibos que voc\u00ea mesmo tinha enviado \u2014 embora a contagem embaixo estivesse contando a propriedade inteira (\"Exibindo 3 de 87\"). Agora \u00e9 simplesmente Transa\u00e7\u00f5es e mostra tudo das suas propriedades. Quer ver s\u00f3 as suas? Toque no novo marcador Somente minhas \u2014 e ele lembra da sua escolha na pr\u00f3xima vez.\n\nTamb\u00e9m revisamos as descri\u00e7\u00f5es abaixo de cada t\u00edtulo de se\u00e7\u00e3o e corrigimos as que n\u00e3o eram bem verdade \u2014 Notas Fiscais agora diz algo diferente para o administrador de grupo que n\u00e3o pode marcar como pago, e a lista de or\u00e7amentos do prestador n\u00e3o se chama mais \"Meus or\u00e7amentos\" quando tamb\u00e9m inclui os que voc\u00ea foi convidado a acompanhar. E os blocos de Configura\u00e7\u00e3o na tela inicial do administrador come\u00e7am recolhidos, j\u00e1 que s\u00e3o os mesmos quatro itens que j\u00e1 est\u00e3o no menu Gerenciar.",
    },
  },
  {
    id: 'v13.15',
    version: 'v13.15',
    date: '2026-07-26',
    title: {
      'en': 'Tax Center: Schedule E totals and 1099 tracking for contractors',
      'pt-BR': 'Central Fiscal: totais do Schedule E e controle de 1099 dos prestadores',
    },
    body: {
      'en':
        "There's a new Tax Center \u2014 tucked under Labs, full admins only \u2014 that turns a year of receipts and invoices into the numbers a tax return actually needs. Your everyday categories stay exactly as they are \u2014 the tax lines live in their own separate list you can rename, hide, or add to. Match each category to a line once on the Mapping tab and every expense sorts itself from then on \u2014 the Schedule E tab then shows a property-by-property breakdown you can hand straight to your accountant. A Capital Review tab collects the bigger jobs and asks one question about each: was this a repair you deduct now, or an improvement you write off over time? It pre-fills a suggested answer and explains its reasoning, but the final call is always yours. The 1099-NEC tab tracks what you've paid each contractor this year and hands you a ready-made W-9 worksheet to give your accountant \u2014 pre-filled with who was paid what, and left blank where they collect the rest. There's nothing to set up and nothing to fill in: payments made by credit card are set aside automatically since the card processor already reports those, and the tab simply tells you the assumptions it made rather than asking you to enter them. Nothing about your contractors is stored beyond the payments themselves \u2014 no names, no tax ID numbers, no W-9 files.",
      'pt-BR':
        "H\u00e1 uma nova Central Fiscal \u2014 dentro de Labs, s\u00f3 para administradores completos \u2014 que transforma um ano de recibos e notas nos n\u00fameros que a declara\u00e7\u00e3o realmente precisa. Suas categorias do dia a dia continuam exatamente como est\u00e3o \u2014 as linhas fiscais ficam em uma lista pr\u00f3pria que voc\u00ea pode renomear, ocultar ou ampliar. Ligue cada categoria a uma linha uma vez na aba Mapeamento e todas as despesas passam a se organizar sozinhas \u2014 a aba Schedule E mostra ent\u00e3o um detalhamento por propriedade que voc\u00ea pode entregar direto ao seu contador. A aba Revis\u00e3o de Capital re\u00fane os servi\u00e7os maiores e faz uma pergunta sobre cada um: foi um reparo que voc\u00ea deduz agora ou uma melhoria que se deprecia ao longo do tempo? Ela j\u00e1 sugere uma resposta e explica o motivo, mas a decis\u00e3o final \u00e9 sempre sua. A aba 1099-NEC acompanha quanto voc\u00ea pagou a cada prestador no ano e entrega uma planilha W-9 pronta para dar ao seu contador \u2014 j\u00e1 preenchida com quem recebeu quanto, e em branco onde ele coleta o resto. N\u00e3o h\u00e1 nada para configurar nem preencher: pagamentos no cart\u00e3o s\u00e3o separados automaticamente, j\u00e1 que a operadora do cart\u00e3o j\u00e1 os declara, e a aba simplesmente informa as suposi\u00e7\u00f5es que fez em vez de pedir que voc\u00ea as digite. Nada sobre seus prestadores \u00e9 guardado al\u00e9m dos pr\u00f3prios pagamentos \u2014 sem nomes, sem n\u00fameros fiscais, sem arquivos de W-9.",
    },
  },
  {
    id: 'v13.14',
    version: 'v13.14',
    date: '2026-07-26',
    title: {
      'en': 'Faster ways to find and filter your transactions',
      'pt-BR': 'Formas mais rápidas de encontrar e filtrar suas transações',
    },
    body: {
      'en':
        "Your transaction list now has one-tap chips for jumping straight to a property, or (if Credit Card Reconciliation is on) to just what's Matched or Unmatched — no need to open the filter panel for the quick stuff. The full filter panel got a redesign too: it opens as a proper bottom sheet on your phone instead of a cramped inline box, with the same options — household, category, match status, date range, amount range — laid out clearly. Long lists now load 20 transactions at a time with a \"Show more\" button at the bottom, so a big history stays fast to scroll. And search, sort, and filtering are now available everywhere the transaction list shows up, including a contractor's own My Receipts and a household admin's own My Transactions — previously those views had no way to search or filter at all.",
      'pt-BR':
        "Sua lista de transações agora tem chips de toque rápido para ir direto a uma propriedade, ou (se a Reconciliação de Cartão de Crédito estiver ativada) para ver só o que está Correspondido ou Não correspondido — sem precisar abrir o painel de filtros para o básico. O painel de filtros completo também foi redesenhado: agora abre como uma folha na parte inferior no celular, em vez de uma caixa apertada embutida na tela, com as mesmas opções — residência, categoria, status de correspondência, período, faixa de valor — organizadas com clareza. Listas longas agora carregam 20 transações por vez, com um botão \"Mostrar mais\" no final, então um histórico grande continua rápido para rolar. E a busca, ordenação e filtros agora estão disponíveis em todos os lugares onde a lista de transações aparece, incluindo Meus Recibos de um prestador e Minhas Transações de um admin de residência — antes essas telas não tinham nenhuma forma de buscar ou filtrar.",
    },
  },
  {
    id: 'v13.13',
    version: 'v13.13',
    date: '2026-07-26',
    title: {
      'en': 'Word-document receipts now open in a preview, just like a PDF',
      'pt-BR': 'Recibos em Word agora abrem em uma prévia, igual a um PDF',
    },
    body: {
      'en':
        "When a forwarded receipt's actual content is a Word document (.docx), tapping it in the inbox used to just download the file — no browser can show a Word document inline the way it shows a PDF. Now a clean, readable preview opens in a new tab instead, generated from the document's own text, so you can glance at the receipt the same way you would a photo or PDF. The original Word file is still there too, right alongside the preview, for anyone who wants the exact original. Also: Auto Reconcile (the \"sweep every statement at once\" tool) is now marked Labs and limited to full admins — it's still being refined, so it's no longer offered to household admins by default.",
      'pt-BR':
        "Quando o conteúdo real de um recibo encaminhado é um documento do Word (.docx), tocar nele na caixa de entrada apenas baixava o arquivo — nenhum navegador consegue exibir um documento do Word incorporado do jeito que exibe um PDF. Agora uma prévia limpa e legível abre em uma nova aba, gerada a partir do texto do próprio documento, para você dar uma olhada no recibo do mesmo jeito que faria com uma foto ou PDF. O arquivo original do Word continua lá também, ao lado da prévia, para quem quiser o original exato. Além disso: a Conciliação automática (a ferramenta que \"varre todas as faturas de uma vez\") agora é marcada como Labs e limitada a administradores completos — ela ainda está sendo aprimorada, então deixou de ser oferecida por padrão a administradores de residência.",
    },
  },
  {
    id: 'v13.12',
    version: 'v13.12',
    date: '2026-07-26',
    title: {
      'en': 'Word-document receipts are read correctly, and a duplicate-suggestion fix',
      'pt-BR': 'Recibos em Word são lidos corretamente, e correção de sugestão duplicada',
    },
    body: {
      'en':
        "Forwarded receipts where the actual receipt is a Word document (.docx) attachment — common with contractor invoices — now get read properly. Previously the Word file was silently skipped and LedgerX tried to read the forwarding email's cover note instead, missing the real vendor/amount/date entirely.\n\nAlso fixed: Reconciliation used to keep suggesting a receipt as a possible match even after that exact receipt had already been matched to a different charge on the same statement — it no longer shows up once it's spoken for.",
      'pt-BR':
        "Recibos encaminhados por e-mail em que o recibo de verdade é um anexo do Word (.docx) — comum em notas de prestadores — agora são lidos corretamente. Antes o arquivo do Word era ignorado silenciosamente e o LedgerX tentava ler o texto de apresentação do e-mail encaminhado, perdendo completamente o fornecedor, valor e data reais.\n\nTambém corrigimos: a Conciliação continuava sugerindo um recibo como possível correspondência mesmo depois de já ter sido associado a outra cobrança da mesma fatura — agora ele deixa de aparecer assim que já está vinculado.",
    },
  },
  {
    id: 'v13.11',
    version: 'v13.11',
    date: '2026-07-26',
    title: {
      'en': 'See what a charge is matched to, and a progress ring on every statement',
      'pt-BR': 'Veja a que uma cobrança está associada, e um anel de progresso em cada fatura',
    },
    body: {
      'en':
        "Tapping an already-matched charge in Reconciliation used to do nothing — the screen just kept showing \"select a line item to see matching receipts,\" even though you'd clearly selected one. Now it shows exactly what that charge is matched to: vendor, date, amount, property, even the receipt photo, with an Undo button right there.\n\nEach card statement in the list now shows a small progress ring on its icon — gray, amber, or green depending on how much of it is matched — so you can tell what still needs attention without opening every one.\n\nA few things were also tightened up behind the scenes: a rare case where adding several transactions in a row could mislink one to the wrong card charge, a case where an unexpected app error could leave the screen permanently blank instead of offering to reload, and some edge cases in Auto Reconcile's data loading.",
      'pt-BR':
        "Tocar em uma cobrança já associada na Conciliação não fazia nada — a tela continuava mostrando \"selecione um lançamento para ver os recibos correspondentes\", mesmo com um item claramente selecionado. Agora ela mostra exatamente a que aquela cobrança está associada: fornecedor, data, valor, propriedade, até a foto do recibo, com um botão de Desfazer ali mesmo.\n\nCada fatura de cartão na lista agora mostra um pequeno anel de progresso no ícone — cinza, âmbar ou verde conforme o quanto já foi associado — para você identificar o que ainda precisa de atenção sem abrir cada uma.\n\nTambém ajustamos alguns detalhes nos bastidores: um caso raro em que adicionar várias transações seguidas podia associar uma à cobrança errada do cartão, um caso em que um erro inesperado no aplicativo podia deixar a tela permanentemente em branco em vez de oferecer recarregar, e alguns casos extremos no carregamento de dados da Conciliação Automática.",
    },
  },
  {
    id: 'v13.10',
    version: 'v13.10',
    date: '2026-07-26',
    title: {
      'en': 'Match a card charge while reviewing a receipt, and a couple of fixes',
      'pt-BR': 'Associe uma cobrança do cartão ao revisar um recibo, e correções',
    },
    body: {
      'en':
        "When you're reviewing a forwarded receipt and saving it as a transaction, LedgerX now shows any likely matching credit card charge right there in the form — pick one and it's linked automatically the moment you save, no extra trip to Reconciliation needed. Only shows up for admins and household admins on properties where Reconciliation is turned on.\n\nAlso fixed: household admins can now see and filter by their own activity in the Activity report — it was quietly excluding your own submissions before, showing only your team's. And Auto Reconcile is sturdier: a couple of edge cases that could leave the screen stuck or blank now show a proper message instead, and any unexpected error in the app shows a real \"something went wrong, reload\" screen rather than going blank.",
      'pt-BR':
        "Ao revisar um recibo encaminhado e salvá-lo como transação, o LedgerX agora mostra ali mesmo no formulário qualquer cobrança do cartão de crédito que provavelmente corresponda a ele — escolha uma e ela é vinculada automaticamente assim que você salvar, sem precisar ir até a Conciliação. Só aparece para administradores e administradores de residência em propriedades com a Conciliação ativada.\n\nTambém corrigimos: administradores de residência agora conseguem ver e filtrar sua própria atividade no Relatório de Atividade — antes ele excluía silenciosamente os próprios envios, mostrando só os da equipe. E a Conciliação Automática ficou mais robusta: algumas situações que podiam deixar a tela travada ou em branco agora mostram uma mensagem adequada, e qualquer erro inesperado no aplicativo mostra uma tela de \"algo deu errado, recarregar\" em vez de ficar em branco.",
    },
  },
  {
    id: 'v13.9',
    version: 'v13.9',
    date: '2026-07-25',
    title: {
      'en': 'Emailed PDF receipts now fill in the form for you',
      'pt-BR': 'Recibos em PDF enviados por e-mail agora preenchem o formulário',
    },
    body: {
      'en':
        "If you forwarded a receipt that arrived as a PDF — which is how most stores send them, Lowe's included — LedgerX was saving it but leaving the form completely blank, so you had to type in the store, date and amount yourself. Photos taken with your phone worked fine, which is why this went unnoticed for a while.\n\nThat's fixed. PDF receipts are now read the same way photos always were, so the vendor, total and date come pre-filled and you just check them and save. This applies to receipts arriving from now on — anything already sitting in your inbox stays as it is.",
      'pt-BR':
        "Se você encaminhava um recibo que chegava em PDF — como a maioria das lojas envia — o LedgerX salvava o arquivo mas deixava o formulário totalmente em branco, e você tinha que digitar loja, data e valor na mão. Fotos tiradas pelo celular funcionavam normalmente, e por isso isso passou despercebido por um tempo.\n\nJá está corrigido. Recibos em PDF agora são lidos do mesmo jeito que as fotos sempre foram, então fornecedor, valor e data vêm preenchidos e você só confere e salva. Vale para os recibos que chegarem de agora em diante — o que já está na sua caixa de entrada continua como está.",
    },
  },
  {
    id: 'v13.8',
    version: 'v13.8',
    date: '2026-07-25',
    title: {
      'en': 'Nothing gets forgotten: review reminders and one-click Auto Reconcile',
      'pt-BR': 'Nada mais é esquecido: lembretes de revisão e Conciliação Automática',
    },
    body: {
      'en':
        "Two things that were quietly piling up are now hard to miss. First, the bell at the top of the screen counts anything waiting on you — receipts you forwarded by email that nobody has reviewed yet, and transactions saved without a category. Tap the count and it takes you straight there. If something sits for more than three days, we'll also send you a short email, and keep nudging every three days until it's cleared.\n\nSecond, Reconciliation has a new \"Auto reconcile\" button. Instead of opening one credit card statement at a time, it compares every unmatched charge across all your statements against every receipt that isn't linked to a statement yet — including receipts still sitting in the inbox. It shows you what it found in a simple table with a confidence score, you untick anything that looks wrong, and apply them all at once. When a statement covers just one property, it even fills the property in for you. Anything it couldn't confidently place is listed underneath, so you always know exactly where you stand.",
      'pt-BR':
        "Duas coisas que se acumulavam em silêncio agora ficam impossíveis de ignorar. Primeiro, o sininho no topo da tela conta tudo que está esperando por você — recibos que você encaminhou por e-mail e ninguém revisou ainda, e transações salvas sem categoria. Toque no número e você vai direto para lá. Se algo ficar parado por mais de três dias, também enviamos um e-mail curto, e continuamos lembrando a cada três dias até resolver.\n\nSegundo, a Conciliação ganhou o botão \"Conciliar automaticamente\". Em vez de abrir uma fatura de cartão por vez, ele compara todos os lançamentos em aberto de todas as suas faturas com todos os recibos que ainda não estão vinculados a nenhuma fatura — incluindo os que estão na caixa de entrada. Ele mostra o que encontrou em uma tabela simples com um índice de confiança, você desmarca o que parecer errado e aplica tudo de uma vez. Quando a fatura cobre apenas uma propriedade, ele já preenche a propriedade para você. O que não deu para identificar com segurança fica listado logo abaixo, para você sempre saber exatamente onde está.",
    },
  },
  {
    id: 'v13.7',
    version: 'v13.7',
    date: '2026-07-25',
    title: {
      'en': 'Activity report now shows forwarded receipts still awaiting review',
      'pt-BR': 'Relatório de Atividade agora mostra recibos encaminhados ainda aguardando revisão',
    },
    body: {
      'en':
        "The Activity report only ever showed a submission once someone had actually reviewed and saved it — so a receipt forwarded by email that was still sitting unreviewed in someone's inbox didn't show up anywhere, even though it had arrived successfully. Now those show up too, as a distinct \"Forwarded — pending review\" entry, so admins can confirm a forward actually made it in without waiting for it to be acted on. It disappears once that person reviews it, since at that point it becomes a normal submission entry instead.",
      'pt-BR':
        "O Relatório de Atividade só mostrava um envio depois que alguém realmente revisava e salvava — então um recibo encaminhado por e-mail que ainda estava sem revisão na caixa de entrada de alguém não aparecia em lugar nenhum, mesmo tendo chegado com sucesso. Agora isso também aparece, como um item distinto \"Encaminhado — aguardando revisão\", para que os administradores possam confirmar que um encaminhamento realmente chegou sem precisar esperar que alguém o revise. Ele desaparece assim que a pessoa revisa o item, já que nesse momento ele vira um envio normal.",
    },
  },
  {
    id: 'v13.6',
    version: 'v13.6',
    date: '2026-07-20',
    title: {
      'en': 'Bug fixes: household lists now sort logically, receipt dates no longer reset',
      'pt-BR': 'Correções: listas de residências agora em ordem lógica, datas de recibos não são mais zeradas',
    },
    body: {
      'en':
        "Two fixes today. First, every household dropdown across the app (adding a transaction, invoices, estimates, exports, and more) now lists properties alphabetically — some of these were showing in an arbitrary order. Second, and more importantly: reviewing a receipt or invoice forwarded to your email inbox could sometimes silently reset its date to today instead of keeping the date on the actual receipt, if our OCR found the vendor and amount but missed the date. It now retries reading the date instead of giving up — the date on the receipt is what you'll see.",
      'pt-BR':
        "Duas correções hoje. Primeiro, todo seletor de residência no app (ao adicionar uma transação, notas fiscais, orçamentos, exportações e outros) agora lista as propriedades em ordem alfabética — algumas apareciam em uma ordem arbitrária. Segundo, e mais importante: revisar um recibo ou nota fiscal encaminhado para sua caixa de entrada de e-mail podia, às vezes, zerar silenciosamente a data para a data de hoje em vez de manter a data do recibo, quando nosso OCR encontrava o fornecedor e o valor mas não a data. Agora ele tenta novamente ler a data em vez de desistir — a data do recibo é o que você verá.",
    },
  },
  {
    id: 'v13.5',
    version: 'v13.5',
    date: '2026-07-20',
    title: {
      'en': 'Credit Card Reconciliation graduates from Labs + a cleaner layout',
      'pt-BR': 'A Conciliação de Cartão sai do Labs + um layout mais limpo',
    },
    body: {
      'en':
        "Credit Card Reconciliation is now a first-class part of LedgerX — it has moved out of the experimental \"Labs\" area and into the main navigation and admin home, right alongside your other work. Nothing about who can use it changed: it's still enabled per property under Manage Households. You can now also re-tag which properties an existing statement covers (open the statement list and tap the building icon), not just at upload time. Along the way we tidied up the interface: the account menu and navigation no longer double up on mobile, and a few labels were made consistent (\"Submit Estimate\", \"Inbox\").",
      'pt-BR':
        "A Conciliação de Cartão de Crédito agora faz parte central do LedgerX — saiu da área experimental \"Labs\" e foi para a navegação principal e a tela inicial do admin, ao lado dos seus outros trabalhos. Nada mudou sobre quem pode usá-la: continua sendo ativada por residência em Gerenciar Residências. Agora você também pode reetiquetar quais residências uma fatura já enviada cobre (abra a lista de faturas e toque no ícone de prédio), não apenas no momento do envio. No caminho, deixamos a interface mais organizada: o menu da conta e a navegação não se duplicam mais no celular, e alguns rótulos ficaram consistentes (\"Enviar Orçamento\", \"Caixa de Entrada\").",
    },
  },
  {
    id: 'v13.4',
    version: 'v13.4',
    date: '2026-07-19',
    title: {
      'en': 'Credit Card Reconciliation: scope a statement to specific properties',
      'pt-BR': 'Conciliação de Cartão: restrinja uma fatura a residências específicas',
    },
    body: {
      'en':
        "When uploading a card statement, you can now optionally pick which property (or properties) it actually covers. Doing so narrows matching to just that property's receipts — plus any receipt that hasn't been categorized yet (wherever it lives) and anything still in the email inbox — which makes automatic matching far more decisive, since it's no longer comparing against every enrolled property's receipts at once. Leave none selected and a statement behaves exactly as before, matching across every enrolled property.",
      'pt-BR':
        "Ao enviar uma fatura de cartão, agora você pode escolher opcionalmente qual residência (ou residências) ela realmente cobre. Isso restringe a associação apenas aos recibos daquela residência — além de qualquer recibo ainda sem categoria (onde quer que esteja) e do que estiver na caixa de entrada de e-mail — o que torna a associação automática muito mais decisiva, já que ela deixa de comparar com os recibos de todas as residências participantes ao mesmo tempo. Se nenhuma for selecionada, a fatura se comporta exatamente como antes, associando com todas as residências participantes.",
    },
  },
  {
    id: 'v13.3',
    version: 'v13.3',
    date: '2026-07-18',
    title: {
      'en': 'Credit Card Reconciliation: auto-match against your inbox, and categorize as you go',
      'pt-BR': 'Conciliação de Cartão: associação automática com a caixa de entrada e categorização durante o processo',
    },
    body: {
      'en':
        "Auto-match on Credit Card Reconciliation now also checks pending receipts sitting in the email inbox, not just ones you've already saved — so a forwarded receipt you haven't gotten around to filing yet can still resolve a card charge. Confirming one of those creates the expense for you (just pick which property it belongs to). And while you're matching, any receipt without a category — inbox-sourced or already on file — gets a quick inline picker so you can categorize it on the spot instead of a separate trip to Edit Expense.",
      'pt-BR':
        "A associação automática na Conciliação de Cartão de Crédito agora também verifica os recibos pendentes na caixa de entrada de e-mail, não apenas os que você já salvou — assim, um recibo encaminhado que você ainda não arquivou pode resolver uma cobrança do cartão. Confirmar uma dessas associações cria a despesa automaticamente (basta escolher a qual residência ela pertence). E, durante a associação, qualquer recibo sem categoria — vindo da caixa de entrada ou já cadastrado — ganha um seletor rápido para categorizar na hora, sem precisar ir até Editar Despesa.",
    },
  },
  {
    id: 'v13.2',
    version: 'v13.2',
    date: '2026-07-18',
    title: {
      'en': 'Credit Card Reconciliation: fix a misread line item by hand',
      'pt-BR': 'Conciliação de Cartão: corrija um lançamento lido errado manualmente',
    },
    body: {
      'en':
        "Statement scanning is good but not perfect — sometimes it misreads a date, garbles a merchant name, or gets a digit wrong on the amount. Admins can now fix any of that directly: tap \"Edit\" on a statement line item (matched or not) to correct its date, description, or amount, right from the reconciliation screen — no need to delete the statement and start over.",
      'pt-BR':
        "A leitura da fatura é boa, mas não é perfeita — às vezes ela lê a data errada, confunde o nome do estabelecimento ou erra um dígito no valor. Agora os administradores podem corrigir isso diretamente: toque em \"Editar\" em qualquer lançamento da fatura (associado ou não) para corrigir a data, a descrição ou o valor, direto na tela de conciliação — sem precisar apagar a fatura e recomeçar.",
    },
  },
  {
    id: 'v13.1',
    version: 'v13.1',
    date: '2026-07-16',
    title: {
      'en': 'Credit Card Reconciliation: comments, @mentions, and a report',
      'pt-BR': 'Conciliação de Cartão: comentários, @menções e um relatório',
    },
    body: {
      'en':
        "Two upgrades to Credit Card Reconciliation in LedgerX Labs. First, you can now leave comments on any statement line and @mention someone to ask about a charge — they get notified (in-app, and by email or WhatsApp depending on their preference) with the full details of the transaction and your question, so they know exactly what you're asking about. A small comment badge shows on any line that has a discussion. Second, admins get a Reconciliation Report: see at a glance which charges have been matched and which haven't, who reconciled each and when, filter by card/status/person/date, and export to CSV — including a one-click \"export unreconciled\" so you can chase down what's still outstanding.",
      'pt-BR':
        "Duas melhorias na Conciliação de Cartão de Crédito no LedgerX Labs. Primeiro, agora você pode deixar comentários em qualquer lançamento da fatura e @mencionar alguém para perguntar sobre uma cobrança — a pessoa é notificada (no app e por e-mail ou WhatsApp, conforme a preferência dela) com todos os detalhes da transação e a sua pergunta, então ela sabe exatamente do que se trata. Uma pequena etiqueta de comentário aparece em qualquer lançamento com discussão. Segundo, os administradores ganham um Relatório de Conciliação: veja rapidamente quais cobranças foram associadas e quais não, quem conciliou cada uma e quando, filtre por cartão/status/pessoa/data e exporte para CSV — incluindo um \"exportar não conciliados\" com um clique para cobrar o que ainda está pendente.",
    },
  },
  {
    id: 'v12.9',
    version: 'v12.9',
    date: '2026-07-16',
    title: {
      'en': 'Credit Card Reconciliation now spans every property',
      'pt-BR': 'Conciliação de Cartão agora abrange todas as propriedades',
    },
    body: {
      'en':
        "When you reconcile a credit card statement, the list of receipts to match against now covers every property enrolled in Labs — not just the ones you personally belong to. A shared card that was used at several properties can be reconciled in one place, and any admin (full admins and household admins alike) can match a charge to the right receipt no matter which property it belongs to. To include a property's receipts, an admin just needs to turn on Labs → Credit Card Reconciliation for that household under Manage Households → Features.",
      'pt-BR':
        "Ao conciliar uma fatura de cartão de crédito, a lista de recibos para associar agora abrange todas as propriedades inscritas no Labs — não apenas aquelas às quais você pertence. Um cartão compartilhado usado em várias propriedades pode ser conciliado em um só lugar, e qualquer administrador (tanto administradores completos quanto administradores de residência) pode associar uma cobrança ao recibo certo, não importa a qual propriedade ele pertença. Para incluir os recibos de uma propriedade, um administrador só precisa ativar Labs → Conciliação de Cartão de Crédito para aquela residência em Gerenciar Residências → Recursos.",
    },
  },
  {
    id: 'v12.8',
    version: 'v12.8',
    date: '2026-07-16',
    title: {
      'en': 'Credit Card Reconciliation: a match now shows whenever the amount lines up',
      'pt-BR': 'Conciliação de Cartão: agora aparece uma correspondência sempre que o valor coincide',
    },
    body: {
      'en':
        "Matching in Credit Card Reconciliation is now driven by the amount. A receipt is suggested for a charge whenever the dollar amount matches — even if the receipt's date is off by weeks (a purchase logged well after it posts) or its vendor name was edited. Neither the date nor the vendor will hide a real match anymore; they only affect the ordering of the suggestions.",
      'pt-BR':
        "A correspondência na Conciliação de Cartão de Crédito agora é guiada pelo valor. Um recibo é sugerido para uma cobrança sempre que o valor em reais coincide — mesmo que a data do recibo esteja semanas diferente (uma compra registrada bem depois de ser lançada) ou o nome do fornecedor tenha sido alterado. Nem a data nem o fornecedor escondem mais uma correspondência real; eles afetam apenas a ordem das sugestões.",
    },
  },
  {
    id: 'v12.7',
    version: 'v12.7',
    date: '2026-07-16',
    title: {
      'en': 'Credit Card Reconciliation: better matching + browse all receipts',
      'pt-BR': 'Conciliação de Cartão: correspondência melhor + navegar por todos os recibos',
    },
    body: {
      'en':
        "Two improvements to Credit Card Reconciliation in LedgerX Labs. First, matching now looks across every property's receipts, so a charge on a shared card finds its receipt even when it lives in a different household than the one you usually work in. Second, when the suggested matches don't include the one you want, you can now search and browse the full list of receipts and pick the right one by hand — no more dead-ends. Perfect amount-and-date matches are also recognized more reliably for one-tap auto-matching.",
      'pt-BR':
        "Duas melhorias na Conciliação de Cartão de Crédito no LedgerX Labs. Primeiro, a correspondência agora considera os recibos de todas as propriedades, então uma cobrança em um cartão compartilhado encontra seu recibo mesmo quando ele está em uma residência diferente daquela em que você costuma trabalhar. Segundo, quando as sugestões não incluem o recibo que você quer, agora você pode buscar e navegar pela lista completa de recibos e escolher o certo manualmente — sem mais becos sem saída. Correspondências exatas de valor e data também são reconhecidas de forma mais confiável para associação automática com um toque.",
    },
  },
  {
    id: 'v12.5',
    version: 'v12.5',
    date: '2026-07-15',
    title: {
      'en': 'Introducing LedgerX Labs: Credit Card Reconciliation',
      'pt-BR': 'Apresentando o LedgerX Labs: Conciliação de Cartão de Crédito',
    },
    body: {
      'en':
        "New: LedgerX Labs, a home for experimental features an admin can turn on per household. The first one is Credit Card Reconciliation — an admin uploads a credit card statement (a CSV export, or just a PDF or photo, which LedgerX reads automatically) and household members match each charge to a receipt already in LedgerX. Suggested matches are ranked for you, a one-tap button clears the obvious ones, and you can also start from a receipt you already have and search for its matching charge. Look for a small violet \"Matched\" tag on transactions that have been reconciled. Admins can rename an uploaded statement any time. Ask an admin to turn it on under Manage Households → Features if you'd like to try it.",
      'pt-BR':
        "Novidade: o LedgerX Labs, um espaço para recursos experimentais que um administrador pode ativar por residência. O primeiro é a Conciliação de Cartão de Crédito — um administrador envia uma fatura de cartão de crédito (uma exportação CSV, ou simplesmente um PDF ou foto, que o LedgerX lê automaticamente) e os membros da residência associam cada cobrança a um recibo já cadastrado no LedgerX. As sugestões de associação já vêm ordenadas, um botão resolve os casos óbvios com um toque, e você também pode partir de um recibo que já tem e buscar a cobrança correspondente. Fique de olho na etiqueta violeta \"Associado\" nas transações já conciliadas. Administradores podem renomear uma fatura enviada a qualquer momento. Peça a um administrador para ativar em Gerenciar Residências → Recursos se quiser experimentar.",
    },
  },
  {
    id: 'v12.2',
    version: 'v12.2',
    date: '2026-07-06',
    title: {
      'en': 'Talk to LedgerX on WhatsApp',
      'pt-BR': 'Converse com o LedgerX pelo WhatsApp',
    },
    body: {
      'en':
        "LedgerX now has a WhatsApp number. Once an admin links your phone, just text it like you'd text a person: send a photo of a receipt and it reads the amount and date for you, or type things like \"add a $120 plumbing invoice for Oak House\". It always shows you a summary and waits for your YES before saving anything. You can also attach more photos to an existing invoice or estimate, and admins can ask for quick reports by texting \"pending\" or \"activity\". In Settings you can choose where your notifications go — email, WhatsApp, or both — and WhatsApp notices tap straight through to the right invoice or estimate.",
      'pt-BR':
        "O LedgerX agora tem um número de WhatsApp. Depois que um administrador vincular seu telefone, é só mandar mensagem como para uma pessoa: envie a foto de um recibo e ele lê o valor e a data para você, ou escreva algo como \"adicionar fatura de encanador de R$120 para Casa Oak\". Ele sempre mostra um resumo e espera seu SIM antes de salvar qualquer coisa. Você também pode anexar mais fotos a uma fatura ou orçamento existente, e administradores podem pedir relatórios rápidos enviando \"pending\" ou \"activity\". Em Configurações, você escolhe para onde vão suas notificações — e-mail, WhatsApp ou ambos — e os avisos no WhatsApp abrem direto na fatura ou orçamento certo.",
    },
  },
  {
    id: 'v12.1',
    version: 'v12.1',
    date: '2026-07-06',
    title: {
      'en': 'Edit invoices & estimates, record how you paid, tidy your bell',
      'pt-BR': 'Edite notas e orçamentos, registre a forma de pagamento e organize o sino',
    },
    body: {
      'en':
        "Three improvements: (1) Admins can now edit the details of any invoice or estimate — handy when a contractor submits an invoice without a number, or a description needs fixing. Open it, tap \"Edit Details\" (invoices) or \"Edit\" (estimates), and correct the fields. (2) When you mark an invoice paid, you can record how it was paid — Venmo, Zelle, ACH, check, credit card, or something else — so your records show the method at a glance. (3) In the notification bell you can now remove individual notifications or clear them all. Removing a notification only clears it from your bell; the underlying invoice, estimate, and chat messages stay exactly as they were.",
      'pt-BR':
        "Três melhorias: (1) Os administradores agora podem editar os detalhes de qualquer nota ou orçamento — útil quando um prestador envia uma nota sem número ou uma descrição precisa de correção. Abra o item, toque em \"Editar detalhes\" (notas) ou \"Editar\" (orçamentos) e ajuste os campos. (2) Ao marcar uma nota como paga, você pode registrar a forma de pagamento — Venmo, Zelle, ACH, cheque, cartão de crédito ou outra — para que seus registros mostrem o método rapidamente. (3) No sino de notificações agora dá para remover notificações individuais ou limpar todas. Remover uma notificação só a apaga do seu sino; a nota, o orçamento e as mensagens do chat permanecem exatamente como estavam.",
    },
  },
  {
    id: 'v12.0',
    version: 'v12.0',
    date: '2026-07-04',
    title: {
      'en': 'Get an email when someone @mentions you in a chat',
      'pt-BR': 'Receba um e-mail quando alguém @mencionar você em uma conversa',
    },
    body: {
      'en':
        "In an estimate conversation, type “@” followed by someone's username to call them out directly — for example “@maria can you take a look?”. They'll get an email letting them know they were mentioned, with a button that opens LedgerX straight to that conversation. Mentions are also highlighted in the chat and show up in the notification bell as “mentioned you”, so nothing important slips past. Only people who can already see that estimate can be mentioned.",
      'pt-BR':
        "Em uma conversa de orçamento, digite “@” seguido do nome de usuário de alguém para chamá-lo diretamente — por exemplo “@maria pode dar uma olhada?”. A pessoa receberá um e-mail avisando que foi mencionada, com um botão que abre o LedgerX direto naquela conversa. As menções também ficam destacadas no chat e aparecem no sino de notificações como “mencionou você”, para que nada importante passe despercebido. Só é possível mencionar quem já pode ver aquele orçamento.",
    },
  },
  {
    id: 'v11.9',
    version: 'v11.9',
    date: '2026-07-12',
    title: {
      'en': 'Add photos to an invoice or estimate any time',
      'pt-BR': 'Adicione fotos a uma nota ou orçamento a qualquer momento',
    },
    body: {
      'en':
        "You no longer have to get every photo right when you first submit. Open any invoice or estimate you can see, and there's now an \"Add photos\" button right under the attachments — snap or pick more pictures and they're added to the record. Anyone on the household can add to a shared invoice or estimate, not just whoever created it. Photos are automatically shrunk to a sharp, readable size before they're saved, so they stay legible while using far less storage. (PDFs are kept exactly as-is.)",
      'pt-BR':
        "Você não precisa mais acertar todas as fotos logo no envio. Abra qualquer nota fiscal ou orçamento que você possa ver e agora há um botão \"Adicionar fotos\" logo abaixo dos anexos — tire ou escolha mais fotos e elas são adicionadas ao registro. Qualquer pessoa da residência pode adicionar a uma nota ou orçamento compartilhado, não apenas quem o criou. As fotos são automaticamente reduzidas para um tamanho nítido e legível antes de salvar, então continuam legíveis usando muito menos armazenamento. (PDFs são mantidos exatamente como estão.)",
    },
  },
  {
    id: 'v11.8',
    version: 'v11.8',
    date: '2026-07-11',
    title: {
      'en': 'Two new email commands: pending & activity',
      'pt-BR': 'Dois novos comandos por e-mail: pending e activity',
    },
    body: {
      'en':
        "Admins and household admins can now get quick answers by email — just send a message to the LedgerX address with one of these as the subject. \"pending\" (or \"todo\") replies with what needs attention: invoices waiting for approval and estimates that have been sitting open for over two weeks (plus, for full admins, how many transactions are uncategorized). \"activity\" replies with a last-7-days summary: new estimates, invoices, and receipts, and how many members haven't signed in recently. As always, replies respect your role — household admins only see their own households.",
      'pt-BR':
        "Administradores e administradores de residência agora podem obter respostas rápidas por e-mail — basta enviar uma mensagem para o endereço do LedgerX com um destes no assunto. \"pending\" (ou \"todo\") responde com o que precisa de atenção: faturas aguardando aprovação e orçamentos parados em aberto há mais de duas semanas (e, para admins completos, quantas transações estão sem categoria). \"activity\" responde com um resumo dos últimos 7 dias: novos orçamentos, faturas e recibos, e quantos membros não acessaram recentemente. Como sempre, as respostas respeitam o seu papel — administradores de residência veem apenas suas próprias residências.",
    },
  },
  {
    id: 'v11.7',
    version: 'v11.7',
    date: '2026-07-10',
    title: {
      'en': 'Tap a notification to jump straight to it',
      'pt-BR': 'Toque numa notificação para ir direto a ela',
    },
    body: {
      'en':
        "The bell just got more useful: tap a notification and LedgerX takes you straight to the item it's about — opening the exact estimate (with its chat thread) or invoice you can view — instead of only marking it read. New message on an estimate? One tap opens the conversation. Works on desktop and mobile alike.",
      'pt-BR':
        "O sininho ficou mais útil: toque numa notificação e o LedgerX leva você direto ao item relacionado — abrindo o orçamento exato (com a conversa) ou a nota fiscal que você pode ver — em vez de apenas marcá-la como lida. Nova mensagem num orçamento? Um toque abre a conversa. Funciona no computador e no celular.",
    },
  },
  {
    id: 'v11.6',
    version: 'v11.6',
    date: '2026-07-09',
    title: {
      'en': 'Tap the logo to go home',
      'pt-BR': 'Toque no logo para voltar ao início',
    },
    body: {
      'en':
        "The LedgerX logo in the top corner is now a Home button on every screen — on desktop and mobile alike. Wherever you are, a few levels deep in a report or a management screen, tap the logo to jump straight back to your home screen. No more feeling stuck.",
      'pt-BR':
        "O logo do LedgerX no canto superior agora é um botão de Início em todas as telas — tanto no computador quanto no celular. Onde quer que você esteja, vários níveis dentro de um relatório ou de uma tela de gestão, toque no logo para voltar direto à tela inicial. Sem mais aquela sensação de ficar preso.",
    },
  },
  {
    id: 'v11.5',
    version: 'v11.5',
    date: '2026-07-08',
    title: {
      'en': 'The bell now shows real notifications',
      'pt-BR': 'O sininho agora mostra notificações de verdade',
    },
    body: {
      'en':
        "The bell in the top corner is now a real notification center. It lights up with a count when there's something new for you — a new message on an estimate you're part of, a new estimate or invoice submitted in your household, or an estimate/invoice that was reviewed or marked paid. Tap the bell to see the list, tap any item to mark it read, or use \"Mark all read\". " +
        "You'll only be notified about things that involve you: you never get a note about your own action, and contractors only hear about the estimates and invoices they submitted. (\"What's New\" — this window — now lives at the bottom of the screen.)",
      'pt-BR':
        "O sininho no canto superior agora é uma central de notificações de verdade. Ele acende com um número quando há algo novo para você — uma nova mensagem em um orçamento do qual você participa, um novo orçamento ou nota fiscal enviado na sua propriedade, ou um orçamento/nota que foi avaliado ou marcado como pago. Toque no sininho para ver a lista, toque em um item para marcá-lo como lido, ou use \"Marcar tudo como lido\". " +
        "Você só é notificado sobre coisas que envolvem você: nunca recebe aviso da sua própria ação, e prestadores só são avisados sobre os orçamentos e notas que eles mesmos enviaram. (As \"Novidades\" — esta janela — agora ficam na parte de baixo da tela.)",
    },
  },
  {
    id: 'v11.4',
    version: 'v11.4',
    date: '2026-07-07',
    title: {
      'en': 'Household admins can submit estimates',
      'pt-BR': 'Admins de propriedade podem enviar orçamentos',
    },
    body: {
      'en':
        "If you're a household admin, you'll now find a Submit Estimate button right next to Add Transaction and Submit Invoice at the top of your panel — so you can file your own estimates without any workarounds.",
      'pt-BR':
        "Se você é admin de propriedade, agora encontra um botão Enviar Orçamento logo ao lado de Adicionar Transação e Enviar Nota Fiscal no topo do seu painel — assim você pode registrar seus próprios orçamentos sem contornos.",
    },
  },
  {
    id: 'v11.3',
    version: 'v11.3',
    date: '2026-07-06',
    title: {
      'en': 'A cleaner, simpler home',
      'pt-BR': 'Uma tela inicial mais limpa e simples',
    },
    body: {
      'en':
        "We tidied up the home screen. It now leads with your main actions and your transactions, and the Summary and charts are tucked into a single \"Insights\" section you can open when you want it. " +
        "You'll also find a Submit button right inside the Estimates and Invoices screens, so you no longer have to go back to the home page to start one. " +
        "Finally, \"What's New\" (this window) has moved to a link at the bottom of the screen — freeing up the bell for real notifications coming soon.",
      'pt-BR':
        "Deixamos a tela inicial mais organizada. Agora ela começa com suas ações principais e suas transações, e o Resumo e os gráficos ficam reunidos em uma única seção \"Análises\" que você abre quando quiser. " +
        "Você também encontra um botão Enviar dentro das telas de Orçamentos e Notas, então não precisa mais voltar à tela inicial para começar um. " +
        "Por fim, as \"Novidades\" (esta janela) foram para um link na parte de baixo da tela — liberando o sininho para notificações de verdade, que chegam em breve.",
    },
  },
  {
    id: 'v11.2',
    version: 'v11.2',
    date: '2026-07-05',
    title: {
      'en': 'Email commands + activity nudges',
      'pt-BR': 'Comandos por e-mail + avisos de atividade',
    },
    body: {
      'en':
        "Two email additions. Email receipts@90ten.life with a one-word subject and get an instant reply: send \"help\" for the command list, or (admins & household admins) \"estimates\" or \"invoices\" for a quick status summary. It only works from the email address saved on your profile. " +
        "And whenever there's new activity on an invoice or estimate in one of your properties, everyone in that property now gets a short heads-up email so they can check in — contractors only hear about the invoices and estimates they submitted themselves.",
      'pt-BR':
        "Duas novidades por e-mail. Envie um e-mail para receipts@90ten.life com uma palavra no assunto e receba uma resposta na hora: mande \"help\" para ver os comandos, ou (admins e admins de propriedade) \"estimates\" ou \"invoices\" para um resumo rápido. Só funciona a partir do e-mail salvo no seu perfil. " +
        "E sempre que houver nova atividade em uma nota ou orçamento de uma das suas propriedades, todos naquela propriedade agora recebem um aviso curto por e-mail para dar uma olhada — prestadores só são avisados sobre as notas e orçamentos que eles mesmos enviaram.",
    },
  },
  {
    id: 'v11.1',
    version: 'v11.1',
    date: '2026-07-05',
    title: {
      'en': 'Estimate reports for your team',
      'pt-BR': 'Relatórios de orçamentos para sua equipe',
    },
    body: {
      'en':
        'Admins and household admins get a new Estimate report — see how many estimates were submitted, accepted, and rejected, your acceptance rate, average decision time, and a per-contractor breakdown. ' +
        'A separate "Open & aging" view lists every estimate still awaiting a decision, oldest first, so nothing slips through the cracks. ' +
        'Estimate activity (submitted, accepted, rejected) now also shows up in the Activity report alongside receipts and invoices.',
      'pt-BR':
        'Administradores e admins de propriedade têm um novo Relatório de orçamentos — veja quantos orçamentos foram enviados, aceitos e recusados, sua taxa de aceitação, o tempo médio de decisão e um detalhamento por prestador. ' +
        'Uma aba separada, "Abertos e parados", lista todos os orçamentos ainda aguardando decisão, dos mais antigos primeiro, para que nada passe despercebido. ' +
        'A atividade de orçamentos (enviados, aceitos, recusados) agora também aparece no Relatório de atividade, ao lado de recibos e notas.',
    },
  },
  {
    id: 'v11.0',
    version: 'v11.0',
    date: '2026-07-05',
    title: {
      'en': 'Talk through estimates as a team',
      'pt-BR': 'Converse sobre orçamentos em equipe',
    },
    body: {
      'en':
        "Everyone on a property can now take part in an estimate's conversation — not just the person who submitted it and admins. " +
        "If you're a household admin or a regular member of the property, you can now post messages in any estimate thread you can see, ask questions, and weigh in. " +
        "(Other contractors on the property still see estimates read-only.)",
      'pt-BR':
        'Agora todos em uma propriedade podem participar da conversa de um orçamento — não apenas quem o enviou e os administradores. ' +
        'Se você é administrador da casa ou membro comum da propriedade, agora pode enviar mensagens em qualquer conversa de orçamento que consiga ver, tirar dúvidas e opinar. ' +
        '(Outros prestadores na propriedade continuam vendo os orçamentos somente leitura.)',
    },
  },
  {
    id: 'v10.9',
    version: 'v10.9',
    date: '2026-07-05',
    title: {
      'en': 'Estimate fixes + fully translated chat',
      'pt-BR': 'Correções de orçamentos + chat traduzido',
    },
    body: {
      'en':
        'Two fixes to the estimates feature. You can now submit a new estimate at any time — the submit button was disappearing once your dashboard filled up with estimates shared from your network. ' +
        'And every message in the estimates area, including the conversation thread and invite notices, now appears fully in your selected language.',
      'pt-BR':
        'Duas correções no recurso de orçamentos. Agora você pode enviar um novo orçamento a qualquer momento — o botão de enviar sumia quando o seu painel enchia de orçamentos compartilhados pela sua rede. ' +
        'E todas as mensagens na área de orçamentos, incluindo a conversa e os avisos de convite, agora aparecem totalmente no idioma selecionado.',
    },
  },
  {
    id: 'v10.8',
    version: 'v10.8',
    date: '2026-07-05',
    title: {
      'en': 'Invite anyone into an estimate',
      'pt-BR': 'Convide qualquer pessoa para um orçamento',
    },
    body: {
      'en':
        'Admins can now invite any user into a specific estimate\'s conversation — even someone who isn\'t a contractor or household member. ' +
        'Open an estimate in the Estimates section, scroll to "Invited participants", type a username, and tap Invite. ' +
        'The invited user immediately sees the estimate in their dashboard and can join the message thread with full read/write access.',
      'pt-BR':
        'Administradores agora podem convidar qualquer usuário para a conversa de um orçamento específico — mesmo quem não é prestador ou membro da propriedade. ' +
        'Abra um orçamento na seção Orçamentos, role até "Participantes convidados", digite um nome de usuário e toque em Convidar. ' +
        'O usuário convidado vê imediatamente o orçamento no seu painel e pode participar da conversa com acesso completo de leitura e escrita.',
    },
  },
  {
    id: 'v10.7',
    version: 'v10.7',
    date: '2026-07-03',
    title: {
      'en': 'Network estimates + billing type',
      'pt-BR': 'Orçamentos da rede + tipo de cobrança',
    },
    body: {
      'en':
        "Two improvements to estimates. First — anyone who shares a property with the contractor can now see their estimates, not just the admin. Open the Estimates section on your dashboard and you'll find quotes from contractors working on your properties, complete with attachments and the conversation thread (read-only). " +
        "Second — every new estimate now requires a billing type: \"Total bill\" or \"Labor only (materials separate)\". This shows as a badge on every estimate card so everyone knows at a glance whether materials are included.",
      'pt-BR':
        'Duas melhorias nos orçamentos. Primeiro — qualquer pessoa que compartilha uma propriedade com o prestador agora pode ver seus orçamentos, não apenas o administrador. Abra a seção Orçamentos no seu painel e encontrará cotações de prestadores que trabalham nas suas propriedades, com anexos e a conversa completa (somente leitura). ' +
        'Segundo — todo novo orçamento agora exige um tipo de cobrança: "Valor total" ou "Somente mão de obra (materiais à parte)". Isso aparece como um selo em cada card de orçamento para que todos saibam de relance se os materiais estão incluídos.',
    },
  },
  {
    id: 'v10.6',
    version: 'v10.6',
    date: '2026-07-02',
    title: {
      'en': 'Admins can submit estimates too',
      'pt-BR': 'Administradores também podem enviar orçamentos',
    },
    body: {
      'en':
        "Estimates aren't just for contractors anymore. If a subcontractor sends you a quote directly, you can now log it yourself — there's a “Submit an estimate” button on your admin home. Pick any property, attach the JPEG or PDF, and it lands in the Estimates section like any other, ready to accept, reject, or discuss.",
      'pt-BR':
        'Os orçamentos não são mais só para prestadores. Se um subcontratado lhe envia uma cotação diretamente, agora você mesmo pode registrá-la — há um botão “Enviar um orçamento” na sua tela inicial de administrador. Escolha qualquer propriedade, anexe o JPEG ou PDF, e ele aparece na seção Orçamentos como qualquer outro, pronto para aceitar, recusar ou discutir.',
    },
  },
  {
    id: 'v10.5',
    version: 'v10.5',
    date: '2026-07-01',
    title: {
      'en': 'Estimates — submit quotes and chat about them',
      'pt-BR': 'Orçamentos — envie cotações e converse sobre elas',
    },
    body: {
      'en':
        "Contractors can now submit estimates, not just invoices. Tap “Submit an estimate”, pick the property, give it a title, and attach a JPEG or PDF — that's it. " +
        "Every estimate has its own conversation thread, so you and the admin can go back and forth right on the estimate: ask questions, clarify scope, agree on a number. A little red badge shows when there's a new message waiting. " +
        "Admins review all estimates from the new Estimates section, accept or reject them, and reply in the same thread. Estimate files are kept on file until an admin deletes them.",
      'pt-BR':
        'Os prestadores agora podem enviar orçamentos, não apenas notas. Toque em “Enviar um orçamento”, escolha a propriedade, dê um título e anexe um JPEG ou PDF — pronto. ' +
        'Cada orçamento tem sua própria conversa, então você e o administrador podem trocar mensagens ali mesmo: tirar dúvidas, esclarecer o escopo, combinar um valor. Um selo vermelho mostra quando há uma nova mensagem esperando. ' +
        'Os administradores revisam todos os orçamentos na nova seção Orçamentos, aceitam ou recusam, e respondem na mesma conversa. Os arquivos de orçamento ficam guardados até que um administrador os exclua.',
    },
  },
  {
    id: 'v10.4',
    version: 'v10.4',
    date: '2026-06-15',
    title: {
      'en': 'Bulk-assign categories, edit invoices in one shot',
      'pt-BR': 'Atribuir categorias em lote, editar notas em uma janela',
    },
    body: {
      'en':
        "Two quality-of-life wins for admins. First — when you open a household in Manage Households, there's now a Categories section with a checkbox list. Tick or untick to assign categories to that household; saves automatically as you go. No more opening the category modal ten times after creating a new property. " +
        "Second — invoice review now has a single Edit button (replacing the old Assign Category one) that opens a dialog with Property, Category, and Admin notes all editable in one place. Change any combination and tap Save.",
      'pt-BR':
        'Duas melhorias rápidas para administradores. Primeiro — ao abrir um domicílio em Gerenciar Domicílios, agora aparece uma seção Categorias com lista de marcação. Marque ou desmarque para atribuir categorias àquele domicílio; salva automaticamente conforme você clica. Não precisa mais abrir a janela de cada categoria dez vezes depois de criar uma nova propriedade. ' +
        'Segundo — a revisão de notas agora tem um único botão Editar (no lugar do antigo Atribuir Categoria) que abre uma janela com Propriedade, Categoria e Notas do admin todos editáveis no mesmo lugar. Mude o que quiser e toque em Salvar.',
    },
  },
  {
    id: 'v10.3',
    version: 'v10.3',
    date: '2026-06-09',
    title: {
      'en': 'Activity report: filter by person on both tabs',
      'pt-BR': 'Relatório de atividade: filtrar por pessoa nas duas abas',
    },
    body: {
      'en':
        "A small but useful follow-up to the Activity screen. The Person filter is now available from the moment you open the report — no need to wait for results to load — and it works on the Last logins tab too, alongside the Household filter. So you can quickly answer questions like 'when did Alex last sign in?' or 'show me everyone in Beach House who hasn't logged in for a while'.",
      'pt-BR':
        'Um ajuste pequeno mas útil na tela de Atividade. O filtro de Pessoa agora aparece desde o momento em que você abre o relatório — sem precisar esperar os resultados carregarem — e também funciona na aba de Últimos acessos, junto com o filtro de Domicílio. Assim dá para responder rapidamente perguntas como "quando o Alex entrou pela última vez?" ou "me mostre quem da Casa de Praia está sem acessar há um tempo".',
    },
  },
  {
    id: 'v10.2',
    version: 'v10.2',
    date: '2026-06-08',
    title: {
      'en': 'See who is active across your team',
      'pt-BR': 'Veja quem está ativo na sua equipe',
    },
    body: {
      'en':
        "Admins and household admins have a new Activity screen. It shows a clean timeline of who submitted receipts, who submitted invoices, and what's been marked paid — across the people you oversee. Tap any row to jump straight into the underlying receipt or invoice. " +
        "There's also a Last logins tab so you can spot who hasn't signed in for a while. Full admins see everyone; household admins see the contractors and members of their own households. Filters for date range, household, person, and event type are right at the top.",
      'pt-BR':
        'Administradores e administradores de domicílio agora têm uma tela de Atividade. Ela mostra uma linha do tempo com quem enviou recibos, quem enviou notas e o que foi marcado como pago — entre as pessoas que você acompanha. Toque em qualquer linha para abrir o recibo ou a nota correspondente. ' +
        'Há também uma aba de Últimos acessos para identificar quem não entra há um tempo. Administradores completos veem todos; administradores de domicílio veem os prestadores e membros dos seus próprios domicílios. Os filtros de período, domicílio, pessoa e tipo de evento ficam no topo.',
    },
  },
  {
    id: 'v10.1',
    version: 'v10.1',
    date: '2026-05-24',
    title: {
      'en': 'Work-in-progress photos & smarter notifications',
      'pt-BR': 'Fotos do trabalho e notificações mais inteligentes',
    },
    body: {
      'en':
        "Two things this release. First — when you submit a receipt or contractor invoice, you can now attach photos of the work itself: before/after shots, materials, the leak you just fixed. No more digging through WhatsApp to find what the job looked like. Photos are saved as compact JPEGs so they don't eat up storage. " +
        "Second — admins (full and household) now get an email the moment a contractor submits a new receipt or invoice. And if you go two weeks without using LedgerX, you'll get a gentle (random, slightly silly) nudge with a link straight back in. We escalate gracefully: a second nudge at 30 days, then about monthly, so no spam.",
      'pt-BR':
        'Duas novidades nesta versão. Primeiro — ao enviar um recibo ou nota de prestador, agora você pode anexar fotos do trabalho em si: antes/depois, materiais, o vazamento que acabou de consertar. Chega de procurar no WhatsApp para lembrar como ficou o serviço. As fotos são salvas como JPEGs compactos para não estourar o armazenamento. ' +
        'Segundo — administradores (completos e de domicílio) agora recebem um e-mail no momento em que um prestador envia um novo recibo ou nota. E se ficar duas semanas sem usar o LedgerX, você recebe um lembrete leve (aleatório, um pouco bobo) com um link direto. A cadência é educada: um segundo lembrete em 30 dias, depois aproximadamente mensal — sem spam.',
    },
  },
  {
    id: 'v10.0',
    version: 'v10.0',
    date: '2026-05-18',
    title: {
      'en': 'Sort your transactions',
      'pt-BR': 'Ordene suas transações',
    },
    body: {
      'en':
        "The transactions list now has a sort control next to the search box. Pick newest or oldest date, highest or lowest amount, or sort alphabetically by vendor or category — it updates instantly without re-loading. " +
        "Sort works on top of any filters you have applied, so you can narrow to a category or household and then re-order what's left.",
      'pt-BR':
        'A lista de transações agora tem um controle de ordenação ao lado da busca. Escolha por data mais recente ou mais antiga, valor maior ou menor, ou ordene alfabeticamente por fornecedor ou categoria — atualiza na hora, sem recarregar. ' +
        'A ordenação se aplica em cima dos filtros, então você pode restringir a uma categoria ou domicílio e depois reordenar o que sobrar.',
    },
  },
  {
    id: 'v9.9',
    version: 'v9.9',
    date: '2026-05-17',
    title: {
      'en': 'Email Inbox now visible to admins',
      'pt-BR': 'Caixa de Entrada agora visível para administradores',
    },
    body: {
      'en':
        "Admins and household admins forwarded receipts to receipts@90ten.life but never saw the resulting cards — the inbox panel only existed on the regular dashboard. " +
        "It now appears on the admin home view too, so every account that can register a sender address can also review the items that arrive. " +
        "Full admins also see a small inbound-activity diagnostic so you can confirm new forwards are reaching the database even when your own inbox is empty.",
      'pt-BR':
        'Administradores e administradores de domicílio encaminhavam recibos para receipts@90ten.life mas nunca viam os cards resultantes — o painel da caixa de entrada só existia no painel comum. ' +
        'Agora ele também aparece na tela inicial do administrador, para que qualquer conta que possa cadastrar um endereço também consiga revisar os itens recebidos. ' +
        'Administradores completos também veem um diagnóstico compacto da atividade de entrada para confirmar que novos encaminhamentos estão chegando ao banco, mesmo quando a sua própria caixa está vazia.',
    },
  },
  {
    id: 'v9.8',
    version: 'v9.8',
    date: '2026-05-15',
    title: {
      'en': 'Email Inbox: re-forward fixes and richer cards',
      'pt-BR': 'Caixa de Entrada: reencaminhar volta a funcionar e cards mais informativos',
    },
    body: {
      'en':
        "If you discarded an email-forwarded receipt and then forwarded it again, the second copy used to vanish silently — the system thought it had already seen it. " +
        "Now the inbox only treats a Message-ID as a duplicate when there's still a pending row for it, so re-forwards land cleanly. " +
        "Cards also now show the extracted vendor, amount, and date as small pills so you can tell similar items apart without opening them, and the inbox refreshes automatically when you switch back to the LedgerX tab.",
      'pt-BR':
        'Se você descartava um recibo encaminhado por e-mail e depois o reenviava, a segunda cópia sumia em silêncio — o sistema achava que já tinha visto. ' +
        'Agora a caixa de entrada só considera duplicado quando ainda existe uma linha pendente para aquela mensagem, então reencaminhamentos aparecem normalmente. ' +
        'Os cards também mostram fornecedor, valor e data extraídos como etiquetas pequenas, e a caixa atualiza automaticamente quando você volta para a aba do LedgerX.',
    },
  },
  {
    id: 'v9.7',
    version: 'v9.7',
    date: '2026-05-11',
    title: {
      'en': 'Smarter year-detection on receipt scans',
      'pt-BR': 'Detecção de ano mais inteligente em recibos',
    },
    body: {
      'en':
        "Receipt scanning occasionally misread a year digit (typically turning a 6 into a 3) and saved expenses with dates years in the past. " +
        "We now sanity-check the year against today's date — if the scanned year falls outside a plausible window, we substitute the current year while keeping the month and day exactly as scanned. " +
        "You can still edit the date on the form if anything looks off.",
      'pt-BR':
        'O escaneamento de recibos às vezes lia um dígito do ano errado (geralmente trocando 6 por 3) e salvava despesas com datas anos no passado. ' +
        'Agora validamos o ano em relação à data de hoje — se o ano detectado estiver fora de uma faixa plausível, substituímos pelo ano atual mantendo o mês e o dia exatamente como foram lidos. ' +
        'Você ainda pode editar a data no formulário se algo parecer errado.',
    },
  },
  {
    id: 'v9.6',
    version: 'v9.6',
    date: '2026-05-10',
    title: {
      'en': 'Email forwarding now matches every sender format',
      'pt-BR': 'Encaminhamento de e-mails reconhece todos os formatos de remetente',
    },
    body: {
      'en':
        "Fixed a quiet bug in the Email Inbox: when a forwarded email arrived with the sender shown as \"Your Name <you@example.com>\" instead of just \"you@example.com\", it wasn't being matched to your account and the message silently disappeared. " +
        "The inbound handler now extracts the bare address from any common From-header format before looking it up, so anything you added under Settings → Email Forwarding will work regardless of how your email client labels the sender.",
      'pt-BR':
        'Corrigimos um bug silencioso na Caixa de Entrada por E-mail: quando um e-mail encaminhado chegava com o remetente no formato "Seu Nome <voce@exemplo.com>" em vez de apenas "voce@exemplo.com", ele não era associado à sua conta e a mensagem sumia sem aviso. ' +
        'O processador agora extrai o endereço puro de qualquer formato comum de cabeçalho From antes de consultar, então qualquer endereço cadastrado em Configurações → Encaminhamento de E-mail vai funcionar, não importa como seu cliente de e-mail rotule o remetente.',
    },
  },
  {
    id: 'v9.5',
    version: 'v9.5',
    date: '2026-05-08',
    title: {
      'en': 'Email notifications for invoices',
      'pt-BR': 'Notificações por e-mail para faturas',
    },
    body: {
      'en':
        "LedgerX now sends automatic email notifications at two key moments: when a contractor or household admin submits a new invoice, all full admins receive an email summary so nothing slips through the cracks; " +
        "and when an admin marks an invoice as paid, the submitter gets a confirmation email. " +
        "Notifications only go to accounts that have a real email address on file — no action needed if you're already set up.",
      'pt-BR':
        'O LedgerX agora envia notificações automáticas por e-mail em dois momentos importantes: quando um contratado ou administrador de propriedade envia uma nova fatura, todos os administradores recebem um resumo por e-mail para que nada passe despercebido; ' +
        'e quando um administrador marca uma fatura como paga, o remetente recebe um e-mail de confirmação. ' +
        'As notificações só são enviadas para contas que possuem um endereço de e-mail real cadastrado — nenhuma ação necessária se você já estiver configurado.',
    },
  },
  {
    id: 'v9.4',
    version: 'v9.4',
    date: '2026-05-08',
    title: {
      'en': 'Under-the-hood reliability fixes',
      'pt-BR': 'Melhorias internas de confiabilidade',
    },
    body: {
      'en':
        "A batch of code quality fixes: receipt scanning now times out cleanly after 30 seconds instead of hanging forever; " +
        "saving a user's property assignments now surfaces errors immediately if something goes wrong instead of silently ignoring them; " +
        "the category security check was tightened so users can only retrieve categories for properties they actually belong to.",
      'pt-BR':
        'Uma série de melhorias de qualidade: o escaneamento de recibos agora encerra corretamente após 30 segundos em vez de travar indefinidamente; ' +
        'ao salvar as atribuições de propriedades de um usuário, erros agora são exibidos imediatamente em vez de serem ignorados silenciosamente; ' +
        'a verificação de segurança de categorias foi reforçada para que usuários só possam acessar categorias das propriedades às quais realmente pertencem.',
    },
  },
  {
    id: 'v9.3',
    version: 'v9.3',
    date: '2026-05-08',
    title: {
      'en': 'Category picker properly scoped per property',
      'pt-BR': 'Seletor de categorias corretamente limitado por propriedade',
    },
    body: {
      'en':
        "Completed the fix for the category picker. The previous attempt missed that permission rules were hiding other properties' category assignments from regular users, making scoped categories look global. " +
        "The picker now runs a server-side check that correctly identifies whether a category belongs to the selected property or is truly available to everyone — no more stray categories showing up where they shouldn't.",
      'pt-BR':
        'Concluímos a correção do seletor de categorias. A tentativa anterior não considerou que as regras de permissão ocultavam as atribuições de categorias de outras propriedades para usuários comuns, fazendo com que categorias restritas parecessem globais. ' +
        'O seletor agora realiza uma verificação no servidor que identifica corretamente se uma categoria pertence à propriedade selecionada ou está realmente disponível para todos — sem mais categorias aparecendo onde não deveriam.',
    },
  },
  {
    id: 'v9.2',
    version: 'v9.2',
    date: '2026-05-08',
    title: {
      'en': 'Category picker now respects property assignments',
      'pt-BR': 'Seletor de categorias agora respeita as atribuições de propriedade',
    },
    body: {
      'en':
        "Fixed a bug where a category that you assigned to one or more specific properties (in Manage Categories) was still showing up in the Add Transaction picker for unrelated properties. " +
        "The picker now matches what you see in Manage Categories: a category appears for a property only if it's truly Global (assigned to none) or explicitly assigned to that property. " +
        "If a user previously saw extra categories that didn't belong to their property, they'll now see only the right ones — no admin action required.",
      'pt-BR':
        'Corrigimos um problema em que uma categoria atribuída a uma ou mais propriedades específicas (em Gerenciar Categorias) ainda aparecia no seletor de Adicionar Transação para outras propriedades. ' +
        'O seletor agora segue o que você vê em Gerenciar Categorias: uma categoria aparece para uma propriedade somente se for realmente Global (sem atribuições) ou estiver explicitamente atribuída àquela propriedade. ' +
        'Se um usuário estava vendo categorias extras que não pertenciam à propriedade dele, agora verá apenas as corretas — sem precisar de ação do administrador.',
    },
  },
  {
    id: 'v9.1',
    version: 'v9.1',
    date: '2026-05-08',
    title: {
      'en': 'Smarter receipt date reading',
      'pt-BR': 'Leitura de data de recibo mais inteligente',
    },
    body: {
      'en':
        "The OCR scanner now knows today's date, so it can self-correct when a receipt year looks implausible — the common '2023 vs 2026' misread is much less likely to slip through. " +
        "We also added a yellow warning banner on the Add Transaction form whenever the date is more than 90 days in the past, so you can catch and fix a bad scan before it skews your spending summary.",
      'pt-BR':
        'O leitor de recibos agora conhece a data de hoje, então consegue se autocorrigir quando o ano do recibo parece improvável — o erro comum de "2023 vs 2026" tem muito menos chance de passar despercebido. ' +
        'Também adicionamos um aviso amarelo no formulário de Adicionar Transação quando a data é de mais de 90 dias atrás, para você identificar e corrigir uma leitura errada antes que ela distorça o seu resumo de gastos.',
    },
  },
  {
    id: 'v9.0',
    version: 'v9.0',
    date: '2026-05-08',
    title: {
      'en': 'Cleaner new-user setup',
      'pt-BR': 'Configuração de novos usuários mais limpa',
    },
    body: {
      'en':
        "New users no longer auto-join every property. When you create a user in Manage Users, the property checklist now starts empty — tick only the ones that user should see, and they get exactly that access. " +
        "We also tightened the receipt RLS so a user's own submissions stay visible to them even if you later move them between properties — no more receipts disappearing on you when memberships change. " +
        "If you have an existing user who already sees every property by mistake, open Manage Users → Households for that user and uncheck the ones you didn't intend.",
      'pt-BR':
        'Novos usuários não entram mais automaticamente em todas as propriedades. Ao criar um usuário em Gerenciar Usuários, a lista de propriedades agora começa vazia — marque apenas as que ele deve ver, e ele recebe exatamente esse acesso. ' +
        'Também reforçamos as permissões dos recibos para que os envios de cada usuário continuem visíveis para ele mesmo se depois você mudar a propriedade dele — chega de recibos sumindo ao trocar de grupo. ' +
        'Se algum usuário já existe e está vendo todas as propriedades por engano, abra Gerenciar Usuários → Residências e desmarque as que você não pretendia.',
    },
  },
  {
    id: 'v8.9',
    version: 'v8.9',
    date: '2026-05-06',
    title: {
      'en': 'Reports by person + last sign-in',
      'pt-BR': 'Relatórios por pessoa + último acesso',
    },
    body: {
      'en':
        "Reports now let admins pick any combination of people in the selected households — not just one person at a time. The submitter's name shows up as a column in the on-screen results, in the CSV export, and on every PDF cell, and you can sort the report by submitter (or by date, amount, vendor, or category). " +
        "Manage Users now also shows each account's last sign-in next to the join date, so it's easy to spot dormant logins.",
      'pt-BR':
        'Os Relatórios agora permitem que administradores escolham qualquer combinação de pessoas nas residências selecionadas — não apenas uma de cada vez. O nome de quem enviou aparece como coluna nos resultados, na exportação CSV e em cada cartão do PDF, e você pode ordenar o relatório por autor (ou por data, valor, fornecedor ou categoria). ' +
        'A tela Gerenciar Usuários também passou a mostrar o último acesso ao lado da data de entrada, facilitando identificar contas inativas.',
    },
  },
  {
    id: 'v8.8',
    version: 'v8.8',
    date: '2026-05-05',
    title: {
      'en': 'Smarter Email Inbox',
      'pt-BR': 'Caixa de Entrada de E-mail mais inteligente',
    },
    body: {
      'en':
        "Three upgrades to forwarded receipts: when you finish reviewing one, you'll see a quick confirmation that it landed in Recent Transactions (or Invoices) and was cleared from the inbox. " +
        'The pending count at the top of the inbox now updates instantly when you discard or save items — no more stale "3" sitting on an empty list. ' +
        "And we now read receipts that come embedded in the email body itself (Uber, airline, SaaS bills, etc.) — not just the ones with a PDF or photo attached.",
      'pt-BR':
        'Três melhorias para recibos encaminhados por e-mail: ao terminar a revisão, você vê uma confirmação rápida de que o item entrou em Transações Recentes (ou Notas Fiscais) e saiu da caixa de entrada. ' +
        'A contagem de pendências no topo da caixa de entrada agora atualiza na hora quando você descarta ou salva — chega de "3" parado em uma lista vazia. ' +
        'E passamos a ler recibos que vêm embutidos no corpo do próprio e-mail (Uber, companhias aéreas, SaaS, etc.) — não só os com PDF ou foto anexados.',
    },
  },
  {
    id: 'v8.7',
    version: 'v8.7',
    date: '2026-05-04',
    title: {
      'en': 'Reports open ready to run',
      'pt-BR': 'Relatórios prontos para rodar',
    },
    body: {
      'en':
        'When you open Reports, all categories are now pre-selected so you can hit Run Report right away. ' +
        'If you only belong to one household, that household is also pre-ticked — no more clicking boxes before you see any results.',
      'pt-BR':
        'Ao abrir Relatórios, todas as categorias agora já vêm marcadas, então você pode clicar em Gerar Relatório na hora. ' +
        'Se você só pertence a uma residência, ela também já fica marcada — chega de clicar em caixinhas antes de ver qualquer resultado.',
    },
  },
  {
    id: 'v8.6',
    version: 'v8.6',
    date: '2026-05-03',
    title: {
      'en': 'Reports now respect privacy',
      'pt-BR': 'Relatórios agora respeitam a privacidade',
    },
    body: {
      'en':
        'Critical fix: regular users running Reports or Export now see only the transactions they personally submitted, matching the Transactions list they already had. ' +
        'Admins and household admins can still see the full picture and now have a "Submitted by" dropdown to narrow a report to a specific person — anyone in the selected household, or just themselves.',
      'pt-BR':
        'Correção importante: usuários comuns ao rodar Relatórios ou Exportar agora veem apenas as transações que eles próprios enviaram, igual à lista de Transações que já tinham. ' +
        'Administradores e administradores de família continuam vendo o todo e agora têm um menu "Enviado por" para filtrar um relatório por uma pessoa específica — qualquer membro da residência selecionada ou apenas você mesmo.',
    },
  },
  {
    id: 'v8.5',
    version: 'v8.5',
    date: '2026-05-03',
    title: {
      'en': 'Cleaner login screen',
      'pt-BR': 'Tela de login mais limpa',
    },
    body: {
      'en':
        'The login screen drops the Sign Up tab. New accounts are always created by an admin (so the right household and category access can be set up for you), so a self-serve sign-up button just led to a dead-end. The login screen is now a single, focused form.',
      'pt-BR':
        'A tela de login removeu a aba Cadastrar. Novas contas são sempre criadas por um administrador (para que o acesso à residência e às categorias certas seja configurado para você), então um botão de cadastro próprio só levava a um beco sem saída. Agora a tela de login é um formulário único e focado.',
    },
  },
  {
    id: 'v8.4',
    version: 'v8.4',
    date: '2026-05-03',
    title: {
      'en': 'Help docs caught up',
      'pt-BR': 'Ajuda em dia',
    },
    body: {
      'en':
        'The in-app help is in sync with everything that just shipped — the new account avatar menu, the simplified Save receipt button, the OCR text toggle, the small-list filter chip, the two-tap delete, and Esc-to-close on every modal.',
      'pt-BR':
        'A ajuda do app está em sincronia com tudo que acabou de chegar — o novo menu suspenso do avatar, o botão Salvar recibo simplificado, o botão de ver texto do OCR, o filtro discreto para listas curtas, a exclusão em dois toques e o Esc para fechar todos os modais.',
    },
  },
  {
    id: 'v8.3',
    version: 'v8.3',
    date: '2026-05-03',
    title: {
      'en': 'Cleaner, calmer, faster',
      'pt-BR': 'Mais limpo, calmo e rápido',
    },
    body: {
      'en':
        'A round of polish across the whole app. The header collapses Settings, Help, and Sign Out into a single account menu. ' +
        'Add Transaction is now one clear button (with a checkbox if you\'re entering a batch). Charts speak your language. ' +
        'Edit Transaction hides raw OCR text behind a toggle. Filters in the transaction list only appear when you actually need them. ' +
        'Delete now asks for a second tap instead of an ugly browser dialog. And every modal closes on Escape.',
      'pt-BR':
        'Uma rodada de polimento em todo o app. O cabeçalho agrupa Configurações, Ajuda e Sair em um único menu da conta. ' +
        'Adicionar Transação agora é um botão claro (com uma caixa de seleção quando você está adicionando vários). Os gráficos falam seu idioma. ' +
        'Editar Transação esconde o texto bruto do OCR atrás de um botão. Os filtros da lista de transações só aparecem quando realmente precisa. ' +
        'Excluir agora pede um segundo toque em vez de uma caixa de diálogo do navegador. E todos os modais fecham com Esc.',
    },
  },
  {
    id: 'v8.2',
    version: 'v8.2',
    date: '2026-05-03',
    title: {
      'en': 'Friendlier first-run screens',
      'pt-BR': 'Telas iniciais mais amigáveis',
    },
    body: {
      'en':
        'When a section is empty — no transactions yet, no invoices yet — the app now shows a warm welcome card with a clear next step instead of a blank box. ' +
        'A single primary button gets you started, and a quiet hint reminds you that you can also forward receipts by email.',
      'pt-BR':
        'Quando uma seção está vazia — sem transações, sem notas fiscais — o app agora mostra um cartão de boas-vindas com um próximo passo claro em vez de uma caixa em branco. ' +
        'Um botão principal te coloca em movimento, e uma dica discreta lembra que você também pode encaminhar recibos por e-mail.',
    },
  },
  {
    id: 'v8.1',
    version: 'v8.1',
    date: '2026-05-03',
    title: {
      'en': 'Welcome tour for new users',
      'pt-BR': 'Tour de boas-vindas para novos usuários',
    },
    body: {
      'en':
        'A friendly 7-step walkthrough now greets first-time visitors right on the login screen — ' +
        'covering snap-a-receipt, email forwarding, organization, charts, and account settings. ' +
        'Tap "Take a quick tour" any time to revisit it in your preferred language.',
      'pt-BR':
        'Um tour amigável de 7 passos agora recebe os visitantes de primeira viagem diretamente na tela de login — ' +
        'mostrando como fotografar recibos, encaminhar por e-mail, organizar, ver gráficos e configurar a conta. ' +
        'Toque em "Fazer um tour rápido" a qualquer momento para revisitá-lo no seu idioma preferido.',
    },
  },
  {
    id: 'v8.0',
    version: 'v8.0',
    date: '2026-05-03',
    title: {
      'en': 'Settings now available everywhere',
      'pt-BR': 'Configurações disponíveis em todo lugar',
    },
    body: {
      'en':
        'The Settings (gear) button is now in the top header for every account, not just regular users. ' +
        'Admins, household admins, and contractors can now change their language, password, real email, ' +
        'and email-forwarding senders without needing someone else to do it for them.',
      'pt-BR':
        'O botão de Configurações (engrenagem) agora aparece no cabeçalho superior para todas as contas, ' +
        'não só usuários comuns. Administradores, administradores de família e contratados agora podem ' +
        'alterar seu idioma, senha, email real e remetentes de encaminhamento sem precisar de ninguém.',
    },
  },
  {
    id: 'v7.9',
    version: 'v7.9',
    date: '2026-05-01',
    title: {
      'en': 'Cleaner admin panel',
      'pt-BR': 'Painel admin mais limpo',
    },
    body: {
      'en':
        'The admin panel has a new home screen with quick actions and navigation tiles. ' +
        'The sidebar is now organized with a collapsible Manage group. ' +
        'Sign out moved to the top-right header, consistent with all other views.',
      'pt-BR':
        'O painel admin tem uma nova tela inicial com ações rápidas e atalhos de navegação. ' +
        'A barra lateral agora tem um grupo "Gerenciar" recolhível. ' +
        'O botão de sair foi movido para o cabeçalho superior direito, consistente com todas as outras telas.',
    },
  },
  {
    id: 'v7.8',
    version: 'v7.8',
    date: '2026-05-01',
    title: {
      'en': 'Help docs caught up',
      'pt-BR': 'Ajuda em dia',
    },
    body: {
      'en':
        "The in-app Help (?) panel and the README now cover everything " +
        "shipped recently: forwarding receipts by email, registering " +
        "sender addresses in Settings, the new \"Review ▾\" picker on " +
        "inbox cards, and the collapsible Dashboard sections. Open Help " +
        "any time you want a refresher.",
      'pt-BR':
        'O painel de Ajuda (?) dentro do app e o README agora cobrem ' +
        'tudo que foi lançado recentemente: encaminhamento de recibos ' +
        'por e-mail, cadastro de remetentes em Configurações, o novo ' +
        'seletor "Revisar ▾" nos cartões da caixa de entrada e as ' +
        'seções recolhíveis do Painel. Abra a Ajuda quando precisar.',
    },
  },
  {
    id: 'v7.7',
    version: 'v7.7',
    date: '2026-05-02',
    title: {
      'en': 'Code cleanup + smarter vendor handling',
      'pt-BR': 'Limpeza de código + melhor gestão de fornecedores',
    },
    body: {
      'en':
        "Removed the automatic vendor-to-category learning that ran silently " +
        "on every save — it was the source of recent save errors and is no " +
        "longer needed now that the global vendor catalog handles auto-fill. " +
        "Also cleaned up duplicated internal code to keep the app fast and " +
        "easier to maintain.",
      'pt-BR':
        "Removemos o aprendizado automático de fornecedor para categoria que " +
        "rodava silenciosamente a cada salvamento — era a causa dos erros " +
        "recentes e não é mais necessário, pois o catálogo global de " +
        "fornecedores já cuida do preenchimento automático. Também limpamos " +
        "código interno duplicado para manter o app rápido e fácil de manter.",
    },
  },
  {
    id: 'v7.6',
    version: 'v7.6',
    date: '2026-05-02',
    title: {
      'en': 'Vendor auto-fill works again',
      'pt-BR': 'Preenchimento automático do fornecedor voltou a funcionar',
    },
    body: {
      'en':
        "When you save a transaction, the app remembers which category " +
        "you picked for that vendor and auto-fills it next time. A " +
        "schema tweak a few days ago quietly broke that learning step, " +
        "so it had been failing in the background. Fixed — your saves " +
        "now memorize vendor → category like before, and the noisy " +
        "console errors during save are gone.",
      'pt-BR':
        "Quando você salva uma transação, o app lembra qual categoria " +
        "você escolheu para aquele fornecedor e preenche automaticamente " +
        "na próxima vez. Uma alteração no esquema de alguns dias atrás " +
        "quebrou silenciosamente esse aprendizado. Corrigido — seus " +
        "salvamentos agora memorizam fornecedor → categoria como antes, " +
        "e os erros barulhentos no console durante o salvamento sumiram.",
    },
  },
  {
    id: 'v7.5',
    version: 'v7.5',
    date: '2026-04-30',
    title: {
      'en': 'Tidier dashboard + smaller review menu',
      'pt-BR': 'Painel mais arrumado + menu de revisão menor',
    },
    body: {
      'en':
        "Each section on the dashboard — Email Inbox, Summary, Spending " +
        "charts, and Transactions — now has a small chevron next to its " +
        "title that lets you collapse or expand it. Your choices stick " +
        "across reloads on this device. We also shrunk the inbox " +
        "\"Review\" action down to a single compact button with a " +
        "dropdown for Receipt vs Invoice, so the cards don't dominate " +
        "the page anymore.",
      'pt-BR':
        'Cada seção do painel — Caixa de Entrada, Resumo, Gráficos de ' +
        'gastos e Transações — agora tem uma pequena seta ao lado do ' +
        'título que permite recolher ou expandir. Suas escolhas ficam ' +
        'salvas neste dispositivo. Também encolhemos o botão "Revisar" ' +
        'da caixa de entrada para um botão compacto com menu suspenso ' +
        'entre Recibo e Nota Fiscal, então os cartões não dominam mais ' +
        'a página.',
    },
  },
  {
    id: 'v7.4',
    version: 'v7.4',
    date: '2026-04-30',
    title: {
      'en': 'You pick: receipt or invoice',
      'pt-BR': 'Você escolhe: recibo ou nota fiscal',
    },
    body: {
      'en':
        "Each item in your email inbox now has two clear buttons — " +
        "\"Review as Receipt\" and \"Review as Invoice\" — so the system " +
        "doesn't have to guess what you forwarded. The form runs full OCR " +
        "after you pick (works for both images and PDFs), so vendor, amount, " +
        "and date pre-fill themselves the same way as a direct upload. You " +
        "can also click any attachment thumbnail in the form to open it " +
        "full-size in a new tab.",
      'pt-BR':
        'Cada item da sua caixa de entrada de e-mail agora tem dois botões ' +
        'claros — "Revisar como Recibo" e "Revisar como Nota Fiscal" — ' +
        'então o sistema não precisa adivinhar o que você encaminhou. O ' +
        'formulário roda o OCR completo depois da sua escolha (funciona ' +
        'para imagens e PDFs), então fornecedor, valor e data são ' +
        'preenchidos automaticamente. Você também pode clicar em qualquer ' +
        'miniatura de anexo no formulário para abrir em tamanho original.',
    },
  },
  {
    id: 'v7.3',
    version: 'v7.3',
    date: '2026-04-30',
    title: {
      'en': 'Email inbox fixes + mobile polish',
      'pt-BR': 'Correções na caixa de entrada de e-mail + ajustes para celular',
    },
    body: {
      'en':
        "Fixed two issues with email-forwarded receipts: the attachment " +
        "thumbnails now show in your inbox, and tapping \"Review & Accept\" " +
        "actually opens the form with the receipt or invoice attached. We " +
        "also tightened the inbox cards on mobile so the subject line wraps " +
        "instead of getting cut off, and added a clear notice when an " +
        "attachment couldn't be auto-read so you know to fill the fields " +
        "in by hand.",
      'pt-BR':
        'Corrigimos dois problemas com recibos enviados por e-mail: as ' +
        'miniaturas dos anexos agora aparecem na sua caixa de entrada, e ' +
        'tocar em "Revisar e Aceitar" realmente abre o formulário com o ' +
        'recibo ou nota anexado. Também ajustamos os cartões da caixa de ' +
        'entrada no celular para que o assunto quebre em várias linhas em ' +
        'vez de ser cortado, e adicionamos um aviso claro quando um anexo ' +
        'não pôde ser lido automaticamente.',
    },
  },
  {
    id: 'v7.1',
    version: 'v7.1',
    date: '2026-04-30',
    title: {
      'en': 'Forward receipts by email',
      'pt-BR': 'Encaminhe recibos por e-mail',
    },
    body: {
      'en':
        "You can now forward any receipt or invoice email straight to " +
        "receipts@90ten.life and it will appear in your dashboard for review. " +
        "Go to Settings → Email Forwarding to register the address(es) you'll " +
        "send from. The system OCR-reads attachments and pre-fills the form — " +
        "just check the details and hit Accept. Unrecognised senders are " +
        "silently ignored, so only your registered addresses land in your inbox.",
      'pt-BR':
        'Agora você pode encaminhar qualquer recibo ou nota fiscal para ' +
        'receipts@90ten.life e ele aparecerá no seu painel para revisão. ' +
        'Vá em Configurações → Encaminhamento por E-mail para registrar os ' +
        'endereços a partir dos quais você enviará. O sistema lê os anexos ' +
        'com OCR e preenche o formulário automaticamente — basta conferir ' +
        'os dados e clicar em Aceitar. Remetentes não reconhecidos são ' +
        'ignorados silenciosamente.',
    },
  },
  {
    id: 'v6.9',
    version: 'v6.9',
    date: '2026-04-30',
    title: {
      'en': "What's New on the login screen",
      'pt-BR': 'Novidades na tela de login',
    },
    body: {
      'en':
        "You no longer need to sign in to see what's been shipped. The new " +
        "\"See what's new\" button on the login screen shows the two most " +
        "recent updates — readable by anyone, no account needed. We also " +
        "tightened up TypeScript types across the board so the app is more " +
        "reliable under the hood.",
      'pt-BR':
        'Você não precisa mais entrar para ver o que foi lançado. O novo ' +
        'botão "Veja o que há de novo" na tela de login exibe as duas ' +
        'atualizações mais recentes — visível para qualquer pessoa, sem ' +
        'conta. Também ajustamos os tipos TypeScript em todo o app para ' +
        'maior confiabilidade.',
    },
  },
  {
    id: 'v6.8',
    version: 'v6.8',
    date: '2026-04-29',
    title: {
      'en': 'Save as template + one-tap reuse',
      'pt-BR': 'Salvar como modelo + reuso em um toque',
    },
    body: {
      'en':
        "Tick \"Save as template\" at the bottom of Add Transaction or " +
        "Submit Invoice and give it a name (\"Monthly Rent\", \"Internet " +
        "Bill\", etc.). Next time, tap \"Use a saved template\" at the top " +
        "of the form to pre-fill every field in one click. Templates are " +
        "private to your account — no shared confusion about whose rent " +
        "template is the right one this month.",
      'pt-BR':
        'Marque "Salvar como modelo" na parte inferior de Adicionar ' +
        'Transação ou Enviar Nota Fiscal e dê um nome ("Aluguel Mensal", ' +
        '"Conta de Internet" etc.). Da próxima vez, toque em "Usar um ' +
        'modelo salvo" no topo do formulário para preencher todos os ' +
        'campos com um clique. Modelos são privados da sua conta — sem ' +
        'confusão sobre qual modelo de aluguel é o correto este mês.',
    },
  },
  {
    id: 'v6.7',
    version: 'v6.7',
    date: '2026-04-29',
    title: {
      'en': 'Possible-duplicate warning on upload',
      'pt-BR': 'Aviso de possível duplicata no envio',
    },
    body: {
      'en':
        "If you upload a receipt with the same vendor, amount, and date " +
        "(±1 day) as one already in this household, an amber banner now " +
        "appears at the top of the form so you can spot a re-upload before " +
        "saving. Same logic for invoices, matched by invoice number within " +
        "the property. The warning is non-blocking — if you really do mean " +
        "to submit, just hit Save.",
      'pt-BR':
        'Se você enviar um recibo com o mesmo fornecedor, valor e data ' +
        '(±1 dia) de outro já registrado nesta residência, um aviso âmbar ' +
        'aparece no topo do formulário para você identificar um reenvio ' +
        'antes de salvar. A mesma lógica vale para notas fiscais, comparando ' +
        'pelo número dentro do imóvel. O aviso não bloqueia — se for ' +
        'mesmo intencional, basta clicar Salvar.',
    },
  },
  {
    id: 'v6.6',
    version: 'v6.6',
    date: '2026-04-29',
    title: {
      'en': 'Vendor catalog with auto-fill',
      'pt-BR': 'Catálogo de fornecedores com preenchimento automático',
    },
    body: {
      'en':
        "When you type a vendor name on Add Transaction, the field now " +
        "autocompletes from a shared catalog — vendors you've used before " +
        "plus globals an admin set up. Picking a known vendor auto-fills " +
        "the category. Admins can curate the global catalog (and any " +
        "household-specific overrides) under Manage Vendors in the admin nav.",
      'pt-BR':
        'Ao digitar um fornecedor em Adicionar Transação, o campo agora ' +
        'se completa automaticamente a partir de um catálogo compartilhado ' +
        '— fornecedores que você já usou mais os globais que o admin ' +
        'configurou. Escolher um fornecedor conhecido preenche a ' +
        'categoria. Administradores gerenciam o catálogo global (e ' +
        'sobrescritas por residência) em Fornecedores no menu admin.',
    },
  },
  {
    id: 'v6.5',
    version: 'v6.5',
    date: '2026-04-29',
    title: {
      'en': "What's New panel",
      'pt-BR': 'Novidades disponíveis',
    },
    body: {
      'en':
        "Tap the bell icon at the top to see what's been shipped recently. " +
        "Bell turns amber with a dot when there's something you haven't read. " +
        "We'll use this to keep you in the loop as new features roll out — no " +
        'more silent updates.',
      'pt-BR':
        'Toque no ícone do sino no topo para ver o que foi lançado recentemente. ' +
        'O sino fica âmbar com um ponto quando há algo que você ainda não leu. ' +
        'Vamos usar este painel para manter você por dentro à medida que novos ' +
        'recursos forem lançados — sem mais atualizações silenciosas.',
    },
  },
  {
    id: 'v6.4',
    version: 'v6.4',
    date: '2026-04-28',
    title: {
      'en': 'Faster, focused receipt scanner',
      'pt-BR': 'Leitor de recibos mais rápido e direto',
    },
    body: {
      'en':
        "Receipt OCR now extracts only what you actually need: vendor, total, " +
        "date, and any handwritten notes. We dropped tax / tip / payment-method " +
        'parsing and itemized recaps — they cluttered the notes field and ' +
        "slowed scans. Category is auto-filled from the vendor catalog instead. " +
        'Invoice scanning is unchanged and still extracts full detail.',
      'pt-BR':
        'A leitura de recibos agora extrai apenas o essencial: fornecedor, total, ' +
        'data e qualquer anotação manuscrita. Removemos extração de imposto, ' +
        'gorjeta, forma de pagamento e resumo de itens — só atrapalhavam o ' +
        'campo de notas e tornavam a leitura mais lenta. A categoria é ' +
        'preenchida pelo catálogo de fornecedores. Notas fiscais continuam ' +
        'extraindo o conjunto completo de campos.',
    },
  },
  {
    id: 'v6.3',
    version: 'v6.3',
    date: '2026-04-28',
    title: {
      'en': 'Privacy fix + admin submitter filter',
      'pt-BR': 'Correção de privacidade + filtro por remetente para admins',
    },
    body: {
      'en':
        "Regular users now only see receipts they personally submitted on " +
        "their dashboard — not other household members'. Admins and household " +
        'admins gained a new "Filter by Submitter" chip row in Analytics with ' +
        'a "Just me" shortcut, plus the recent-transactions list now shows the ' +
        '@username next to each row.',
      'pt-BR':
        'Usuários comuns agora veem somente os recibos que enviaram, não os de ' +
        'outros membros da residência. Administradores e administradores de ' +
        'imóvel ganharam um filtro "Filtrar por Remetente" em Análises com ' +
        'atalho "Somente eu", e a lista de transações recentes mostra o ' +
        '@usuário ao lado de cada linha.',
    },
  },
];

// Read-state helpers live in releaseNotesMeta.ts (re-exported here for
// existing imports). Remember to bump LATEST_RELEASE_ID there too.
export {
  latestReleaseId, getLastSeenReleaseId, setLastSeenReleaseId, hasUnreadReleases,
} from './releaseNotesMeta';
