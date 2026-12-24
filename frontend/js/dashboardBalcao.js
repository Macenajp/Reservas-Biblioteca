(() => {
  const {
    porId,
    doisDigitos,
    formatarDuracao,
    obterEmailUsuario,
    obterHorarioBase,
    mostrarNotificacao,
    exigirLogin,
    sairDaConta,
  } = window.App;

  if (!exigirLogin()) return;

  const duracoesGrupo = [60, 120, 180];
  const tiposSala = {
    I: { nome: 'Individual', duracoes: [60, 120], minimo: 1, maximo: 2 },
    G: { nome: 'Grupo', duracoes: duracoesGrupo, minimo: 3, maximo: 10 },
    M: { nome: 'Grupo Multimídia', duracoes: duracoesGrupo, minimo: 3, maximo: 10 },
  };
  const capacidadesGrupo = [6, 6, 6, 6, 6, 6, 6, 6, 6, 6, 8, 8, 8, 10, 10, 10];
  const capacidadesMultimidia = [6, 8, 10];
  const capacidadeDaSala = (tipo, indice) =>
    tipo === 'I' ? 2 : tipo === 'G' ? capacidadesGrupo[indice] || 8 : capacidadesMultimidia[indice] || 8;

  /* Situação inicial de cada sala: L = livre, O = ocupada, R = reservada, B = bloqueada */
  const mapaInicial = { I: 'LOLLRLOLBLLOLRLOLL', G: 'LLOLRLLOLOLBLROL', M: 'LLL' };
  const situacaoPorLetra = { L: 'livre', O: 'ocupada', R: 'reservada', B: 'bloqueada' };

  const situacoesSala = {
    livre: { nome: 'Livre', nomePlural: 'Livres', icone: 'confirmado' },
    reservada: { nome: 'Reservada', nomePlural: 'Reservadas', icone: 'relogio' },
    ocupada: { nome: 'Em uso', nomePlural: 'Em uso', icone: 'chave' },
    bloqueada: { nome: 'Bloqueada', nomePlural: 'Bloqueadas', icone: 'bloqueio' },
  };

  const situacoesReserva = {
    aguardando: { nome: 'Aguardando retirada', icone: 'relogio', tom: 'reservada' },
    esgotada: { nome: 'Tolerância esgotada', icone: 'alerta', tom: 'ocupada' },
    emUso: { nome: 'Em uso', icone: 'chave', tom: 'ocupada' },
    encerrada: { nome: 'Encerrada', icone: 'confirmado', tom: 'livre' },
    naoCompareceu: { nome: 'Não compareceu', icone: 'cancelado', tom: 'bloqueada' },
  };

  const desenhosIcones = {
    confirmado: '<path d="M5 12l5 5 9-10"/>',
    cancelado: '<path d="M6 6l12 12M18 6L6 18"/>',
    relogio: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    bloqueio: '<circle cx="12" cy="12" r="9"/><path d="M5 5l14 14"/>',
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    repetir: '<path d="M4 12a8 8 0 1 0 3-6M4 4v4h4"/>',
    informacao: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M12 11v5"/>',
  };

  const telas = [
    { id: 'painel-do-dia', nome: 'Painel do dia', icone: 'chave' },
    { id: 'repescagem', nome: 'Repescagem', icone: 'repetir' },
    { id: 'bloqueio-salas', nome: 'Bloqueio de salas', icone: 'bloqueio' },
  ];

  const minutosTolerancia = 15;

  let salas;
  let reservas;
  let horarioBase;
  let instanteInicial;
  let proximoNumero;
  let telaAtual = telas[0].id;
  let tipoSelecionado = 'I';
  let salaSelecionada = null;

  /* ----- Utilidades ----- */
  function formatarHora(totalMinutos) {
    const minutos = Math.floor(totalMinutos);
    return doisDigitos(Math.floor(minutos / 60) % 24) + ':' + doisDigitos(minutos % 60);
  }

  const minutosAgora = () => horarioBase.minutos + (Date.now() - instanteInicial) / 60000;
  /* Sábado funciona 09:00–12:00; nos demais dias, 07:00–22:00 */
  const aberturaDoDia = () => (horarioBase.diaSemana === 6 ? 540 : 420);
  const limiteDoDia = () => (horarioBase.diaSemana === 6 ? 720 : 1320);
  const buscarSala = (id) => salas.find((sala) => sala.id === id);
  const salasLivres = (tipo) =>
    salas.filter((sala) => sala.tipo === tipo && sala.situacao === 'livre');

  function criarIcone(nome, tamanho = 16) {
    return (
      '<svg width="' +
      tamanho +
      '" height="' +
      tamanho +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      desenhosIcones[nome] +
      '</svg>'
    );
  }

  /* ----- Dados simulados ----- */
  function criarReserva(sala, situacao, inicio, duracao, repescagem = false) {
    reservas.push({ 
      codigo: 'R-' + proximoNumero++,
      sala: sala.id,
      tipo: sala.tipo,
      situacao,
      inicio,
      fim: inicio + duracao,
      repescagem,
    });
  }

  function iniciarDados() {
    horarioBase = obterHorarioBase();
    instanteInicial = Date.now();
    salas = [];
    reservas = [];
    proximoNumero = 4100;

    Object.keys(tiposSala).forEach((tipo) => {
      mapaInicial[tipo].split('').forEach((letra, indice) => {
        const situacao = situacaoPorLetra[letra];
        const motivo = situacao === 'bloqueada' ? (tipo === 'I' ? 'Manutenção' : 'Limpeza') : '';
        salas.push({
          id: tipo + doisDigitos(indice + 1),
          tipo,
          situacao,
          motivo,
          capacidadeMax: capacidadeDaSala(tipo, indice),
        });
      });
    });

    const abertura = aberturaDoDia();
    const limite = limiteDoDia();
    const horaAtual = Math.floor(horarioBase.minutos / 60) * 60;

    function ajustarBloco(inicioDesejado, duracaoDesejada) {
      const inicio = Math.max(abertura, Math.min(limite - 60, inicioDesejado));
      const duracao = Math.min(duracaoDesejada, limite - inicio);
      return { inicio, duracao };
    }

    const deslocamentosAguardando = [-60, 0, 60, 120];
    const deslocamentosEmUso = [-60, -60, -120, 0, -60, -120, 0, -60];

    salas.forEach((sala) => {
      if (sala.situacao === 'reservada') {
        const bloco = ajustarBloco(horaAtual + deslocamentosAguardando.shift(), 60);
        criarReserva(sala, 'aguardando', bloco.inicio, bloco.duracao);
      }
      if (sala.situacao === 'ocupada') {
        const bloco = ajustarBloco(
          horaAtual + deslocamentosEmUso.shift(),
          sala.tipo === 'I' ? 120 : 180,
        );
        criarReserva(sala, 'emUso', bloco.inicio, bloco.duracao);
      }
    });

    if (horaAtual - 240 >= abertura) criarReserva(salas[0], 'encerrada', horaAtual - 240, 120);
    if (horaAtual - 300 >= abertura) criarReserva(salas[18], 'encerrada', horaAtual - 300, 180);
    if (horaAtual - 180 >= abertura) criarReserva(salas[2], 'naoCompareceu', horaAtual - 180, 60);
  }

  function situacaoAtual(reserva) {
    const atrasada =
      reserva.situacao === 'aguardando' && minutosAgora() > reserva.inicio + minutosTolerancia;
    return atrasada ? 'esgotada' : reserva.situacao;
  }

  /* ----- Renderização das telas ----- */
  function exibirTela() {
    porId('navegacao').innerHTML = telas
      .map(
        (tela) =>
          '<button type="button" data-tela="' +
          tela.id +
          '"' +
          (tela.id === telaAtual ? ' aria-current="page"' : '') +
          '>' +
          criarIcone(tela.icone, 18) +
          tela.nome +
          '</button>',
      )
      .join('');
    porId('titulo-pagina').textContent = telas.find((tela) => tela.id === telaAtual).nome;
    telas.forEach((tela) => {
      porId(tela.id).hidden = tela.id !== telaAtual;
    });
    const secao = porId(telaAtual);
    secao.classList.remove('surgir');
    void secao.offsetWidth;
    secao.classList.add('surgir');
  }

  function atualizarRelogio() {
    const dia = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'][horarioBase.diaSemana];
    porId('relogio').innerHTML =
      criarIcone('relogio', 14) +
      dia +
      ', ' +
      formatarHora(minutosAgora()) +
      ' · Horário de Brasília';
    porId('aviso-simulacao').hidden = !horarioBase.simulado;
    if (horarioBase.simulado) {
      porId('aviso-simulacao').innerHTML =
        criarIcone('informacao', 18) +
        '<span>Fora do expediente ou modo de demonstração: exibindo um horário simulado (' +
        dia +
        ', 15:05).</span>';
    }
  }

  function atualizarResumo() {
    porId('resumo').innerHTML = Object.entries(situacoesSala)
      .map(([chave, situacao]) => {
        const total = salas.filter((sala) => sala.situacao === chave).length;
        return (
          '<div class="cartao cartao-resumo"><span class="icone-resumo tom-' +
          chave +
          '">' +
          criarIcone(situacao.icone, 20) +
          '</span><div><b>' +
          total +
          '</b><span>' +
          situacao.nomePlural +
          '</span></div></div>'
        );
      })
      .join('');
  }

  function correspondeAoFiltro(situacao, filtro) {
    if (filtro === 'todas') return true;
    if (filtro === 'aguardando') return situacao === 'aguardando' || situacao === 'esgotada';
    if (filtro === 'encerradas') return situacao === 'encerrada' || situacao === 'naoCompareceu';
    return situacao === filtro;
  }

  function criarBotaoAcao(acao, codigo, texto) {
    return (
      '<button class="botao-acao" data-acao="' +
      acao +
      '" data-codigo="' +
      codigo +
      '">' +
      texto +
      '</button>'
    );
  }

  function criarLinhaReserva(reserva, agora) {
    const chave = situacaoAtual(reserva);
    const situacao = situacoesReserva[chave];
    let detalhe = '';
    let acao = '<span class="texto-ajuda">—</span>';

    if (chave === 'aguardando') {
      const espera = reserva.inicio - agora;
      detalhe =
        espera > 0
          ? 'Começa em ' + Math.ceil(espera) + ' min'
          : 'Tolerância: restam ' +
            Math.ceil(reserva.inicio + minutosTolerancia - agora) +
            ' min';
      if (espera <= 0) acao = criarBotaoAcao('retirar', reserva.codigo, 'Registrar retirada');
    }
    if (chave === 'esgotada') {
      detalhe =
        'Passou ' + Math.floor(agora - reserva.inicio - minutosTolerancia) + ' min do prazo';
      acao = criarBotaoAcao('naoCompareceu', reserva.codigo, 'Marcar não comparecimento');
    }
    if (chave === 'emUso') {
      detalhe =
        reserva.fim < agora
          ? 'Tempo excedido há ' + Math.floor(agora - reserva.fim) + ' min'
          : 'Termina às ' + formatarHora(reserva.fim);
      acao = criarBotaoAcao('devolver', reserva.codigo, 'Registrar devolução');
    }

    const selo = reserva.repescagem
      ? '<small><span class="etiqueta etiqueta-repescagem tom-aviso">' +
        criarIcone('repetir', 12) +
        'Repescagem</span></small>'
      : '';

    return (
      '<tr><td><b>' +
      reserva.codigo +
      '</b>' +
      selo +
      '</td>' +
      '<td><b>' +
      reserva.sala +
      '</b><small>' +
      tiposSala[reserva.tipo].nome +
      '</small></td>' +
      '<td>' +
      formatarHora(reserva.inicio) +
      '–' +
      formatarHora(reserva.fim) +
      '</td>' +
      '<td><span class="etiqueta tom-' +
      situacao.tom +
      '">' +
      criarIcone(situacao.icone, 14) +
      situacao.nome +
      '</span>' +
      (detalhe ? '<small>' + detalhe + '</small>' : '') +
      '</td>' +
      '<td>' +
      acao +
      '</td></tr>'
    );
  }

  function atualizarTabela() {
    const filtro = porId('filtro-situacao').value;
    const termo = porId('busca').value.trim().toUpperCase();
    const agora = minutosAgora();
    const visiveis = reservas
      .filter((reserva) => correspondeAoFiltro(situacaoAtual(reserva), filtro))
      .filter((reserva) => reserva.codigo.includes(termo) || reserva.sala.includes(termo))
      .sort((a, b) => a.inicio - b.inicio);
    porId('linhas-reservas').innerHTML = visiveis.length
      ? visiveis.map((reserva) => criarLinhaReserva(reserva, agora)).join('')
      : '<tr><td colspan="5" class="texto-ajuda celula-vazia">Nenhuma reserva encontrada.</td></tr>';
  }

  function atualizarRepescagem() {
    porId('seletor-tipo').innerHTML = Object.entries(tiposSala)
      .map(
        ([chave, tipo]) =>
          '<button type="button" data-tipo="' +
          chave +
          '" aria-pressed="' +
          (chave === tipoSelecionado) +
          '">' +
          tipo.nome +
          '</button>',
      )
      .join('');

    const livres = salasLivres(tipoSelecionado);
    porId('sala-escolhida').innerHTML = livres.length
      ? livres
          .map(
            (sala) =>
              '<option value="' +
              sala.id +
              '">' +
              sala.id +
              ' (até ' +
              sala.capacidadeMax +
              ' pessoas)</option>',
          )
          .join('')
      : '<option value="">Sem salas livres</option>';

    const tipoAtual = tiposSala[tipoSelecionado];
    const inicioAtual = Math.floor(minutosAgora() / 5) * 5;
    const fimBlocoAtual = Math.min(limiteDoDia(), (Math.floor(inicioAtual / 60) + 1) * 60);
    const restanteBloco = fimBlocoAtual - inicioAtual;
    const opcoesDuracao = [];
    if (restanteBloco >= 15 && restanteBloco < 60) {
      opcoesDuracao.push({
        minutos: restanteBloco,
        rotulo:
          formatarDuracao(restanteBloco) +
          ' (restante do bloco até ' +
          formatarHora(fimBlocoAtual) +
          ')',
      });
    }
    tipoAtual.duracoes.forEach((minutos) => {
      if (inicioAtual + minutos <= limiteDoDia()) {
        opcoesDuracao.push({ minutos, rotulo: formatarDuracao(minutos) });
      }
    });
    porId('duracao').innerHTML = opcoesDuracao.length
      ? opcoesDuracao
          .map((item) => '<option value="' + item.minutos + '">' + item.rotulo + '</option>')
          .join('')
      : '<option value="">Sem tempo disponível hoje</option>';
    porId('numero-pessoas').value = tipoAtual.minimo;

    porId('salas-livres').innerHTML = Object.entries(tiposSala)
      .map(([chave, tipo]) => {
        const lista = salasLivres(chave);
        const itens = lista.length
          ? lista
              .map(
                (sala) =>
                  '<span class="sala sala-livre">' +
                  criarIcone('confirmado', 13) +
                  sala.id +
                  '</span>',
              )
              .join('')
          : '<span class="texto-ajuda">Nenhuma sala livre.</span>';
        return (
          '<p class="titulo-grupo">' +
          tipo.nome +
          ' · ' +
          lista.length +
          ' livres</p><div class="lista-salas">' +
          itens +
          '</div>'
        );
      })
      .join('');
  }

  function criarBotaoSala(sala) {
    const situacao = situacoesSala[sala.situacao];
    return (
      '<button type="button" class="sala sala-' +
      sala.situacao +
      '" data-sala="' +
      sala.id +
      '" aria-pressed="' +
      (salaSelecionada === sala.id) +
      '" aria-label="Sala ' +
      sala.id +
      ', ' +
      situacao.nome +
      '">' +
      criarIcone(situacao.icone, 13) +
      sala.id +
      '</button>'
    );
  }

  function criarDetalheSala(sala) {
    if (!sala) {
      return '<p class="texto-ajuda">Escolha uma sala ao lado para bloquear ou desbloquear.</p>';
    }
    const situacao = situacoesSala[sala.situacao];
    const resumo =
      '<p><b class="detalhe-titulo-sala">' +
      sala.id +
      '</b> · ' +
      tiposSala[sala.tipo].nome +
      '</p>' +
      '<p class="detalhe-status-sala"><span class="etiqueta tom-' +
      sala.situacao +
      '">' +
      criarIcone(situacao.icone, 14) +
      situacao.nome +
      '</span></p>';

    if (sala.situacao === 'livre') {
      return (
        resumo +
        '<label class="rotulo" for="motivo-bloqueio">Motivo do bloqueio</label>' +
        '<select class="campo" id="motivo-bloqueio"><option>Manutenção</option><option>Limpeza</option><option>Evento</option></select>' +
        '<button class="botao-principal" data-acao="bloquear" type="button">Bloquear sala</button>'
      );
    }
    if (sala.situacao === 'bloqueada') {
      return (
        resumo +
        '<p class="texto-ajuda">Motivo: ' +
        sala.motivo +
        '</p><button class="botao-principal" data-acao="desbloquear" type="button">Desbloquear sala</button>'
      );
    }
    return (
      resumo +
      '<p class="texto-ajuda">Sala ' +
      (sala.situacao === 'ocupada' ? 'em uso' : 'reservada') +
      '. Registre a devolução ou o não comparecimento no Painel do dia antes de bloquear.</p>'
    );
  }

  function atualizarBloqueio() {
    porId('mapa-salas').innerHTML = Object.entries(tiposSala)
      .map(
        ([chave, tipo]) =>
          '<p class="titulo-grupo">' +
          tipo.nome +
          '</p><div class="lista-salas">' +
          salas
            .filter((sala) => sala.tipo === chave)
            .map(criarBotaoSala)
            .join('') +
          '</div>',
      )
      .join('');
    porId('painel-sala').innerHTML =
      '<h2>Sala selecionada</h2>' + criarDetalheSala(buscarSala(salaSelecionada));
  }

  function atualizarTudo() {
    atualizarRelogio();
    atualizarResumo();
    atualizarTabela();
    atualizarRepescagem();
    atualizarBloqueio();
  }

  function mostrarErro(mensagem) {
    porId('alerta-erro').querySelector('span').textContent = mensagem;
    porId('alerta-erro').classList.add('visivel');
  }

  const ocultarErro = () => porId('alerta-erro').classList.remove('visivel');

  function aoClicarEmBotao(idContainer, tratar) {
    porId(idContainer).addEventListener('click', (evento) => {
      const botao = evento.target.closest('button');
      if (botao) tratar(botao.dataset);
    });
  }

  /* ----- Eventos ----- */
  aoClicarEmBotao('navegacao', ({ tela }) => {
    telaAtual = tela;
    exibirTela();
  });

  document.querySelectorAll('[data-acao="sair"]').forEach((botao) => {
    botao.addEventListener('click', sairDaConta);
  });

  porId('filtro-situacao').addEventListener('change', atualizarTabela);
  porId('busca').addEventListener('input', atualizarTabela);

  aoClicarEmBotao('linhas-reservas', ({ acao, codigo }) => {
    const reserva = reservas.find((item) => item.codigo === codigo);
    const sala = buscarSala(reserva.sala);
    if (acao === 'retirar') {
      reserva.situacao = 'emUso';
      sala.situacao = 'ocupada';
      mostrarNotificacao('Chave da sala ' + sala.id + ' entregue.');
    }
    if (acao === 'devolver') {
      reserva.situacao = 'encerrada';
      sala.situacao = 'livre';
      mostrarNotificacao('Devolução registrada. Sala ' + sala.id + ' livre.');
    }
    if (acao === 'naoCompareceu') {
      reserva.situacao = 'naoCompareceu';
      sala.situacao = 'livre';
      mostrarNotificacao('Sala ' + sala.id + ' liberada para repescagem.');
    }
    atualizarTudo();
  });

  aoClicarEmBotao('seletor-tipo', ({ tipo }) => {
    tipoSelecionado = tipo;
    ocultarErro();
    atualizarRepescagem();
  });

  porId('formulario-reserva').addEventListener('submit', (evento) => {
    evento.preventDefault();
    ocultarErro();
    const idSala = porId('sala-escolhida').value;
    const duracao = Number(porId('duracao').value);
    const pessoas = Number(porId('numero-pessoas').value);
    const matricula = porId('matricula').value.replace(/\D/g, '');
    const { nome, minimo, maximo } = tiposSala[tipoSelecionado];

    if (!idSala) return mostrarErro('Não há salas livres desse tipo agora.');
    const sala = buscarSala(idSala);
    if (!duracao) {
      return mostrarErro('Não há mais tempo disponível até o encerramento das reservas hoje.');
    }
    if (!(pessoas >= minimo && pessoas <= maximo)) {
      return mostrarErro(
        'Para sala ' + nome + ', informe de ' + minimo + ' a ' + maximo + ' pessoas.',
      );
    }
    if (sala && pessoas > sala.capacidadeMax) {
      return mostrarErro(
        'A sala ' +
          sala.id +
          ' comporta no máximo ' +
          sala.capacidadeMax +
          ' pessoas. Escolha uma sala maior.',
      );
    }
    if (matricula.length < 6) {
      return mostrarErro('Informe a matrícula com pelo menos 6 dígitos.');
    }
    const inicio = Math.floor(minutosAgora() / 5) * 5;
    if (inicio + duracao > limiteDoDia()) {
      return mostrarErro(
        'A reserva não pode passar de ' +
          formatarHora(limiteDoDia()) +
          ', limite de reservas do dia.',
      );
    }

    sala.situacao = 'ocupada';
    criarReserva(sala, 'emUso', inicio, duracao, true);
    porId('matricula').value = '';
    mostrarNotificacao('Repescagem registrada. Entregue a chave da sala ' + idSala + '.');
    atualizarTudo();
  });

  aoClicarEmBotao('mapa-salas', ({ sala }) => {
    salaSelecionada = sala;
    atualizarBloqueio();
  });

  aoClicarEmBotao('painel-sala', ({ acao }) => {
    const sala = buscarSala(salaSelecionada);
    if (acao === 'bloquear') {
      sala.situacao = 'bloqueada';
      sala.motivo = porId('motivo-bloqueio').value;
      mostrarNotificacao('Sala ' + sala.id + ' bloqueada: ' + sala.motivo + '.');
    }
    if (acao === 'desbloquear') {
      sala.situacao = 'livre';
      sala.motivo = '';
      mostrarNotificacao('Sala ' + sala.id + ' desbloqueada.');
    }
    atualizarTudo();
  });

  window.addEventListener('hashchange', () => {
    iniciarDados();
    atualizarTudo();
  });

  setInterval(() => {
    atualizarRelogio();
    atualizarTabela();
  }, 30000);

  const emailBalcao = porId('email-balcao');
  if (emailBalcao) emailBalcao.textContent = obterEmailUsuario();

  iniciarDados();
  exibirTela();
  atualizarTudo();
})();
