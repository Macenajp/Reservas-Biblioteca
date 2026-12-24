(() => {
  const ROTAS = {
    inicio: 'salas.html',
    fazerReserva: 'fazerReservas.html',
    minhasReservas: 'minhasReservas.html',
    advertencias: 'minhasReservas.html#advertencias',
    perfil: 'perfil.html',
    balcao: 'dashboardBalcao.html',
    login: 'index.html',
  };

  const CHAVE_EMAIL = 'reservas_usuario_email';
  const CHAVE_NOTIFICACOES_LIDAS = 'reservas_notificacoes_lidas';
  const EMAIL_PADRAO = 'aluno@pucpr.edu.br';
  const EMAIL_BALCAO = 'balcao@pucpr.edu.br';

  const ICONES_NOTIFICACAO = {
    chave: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>',
    confirmado: '<path d="M5 12l5 5 9-10"/>',
    alerta: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
  };

  const notificacoesIniciais = [
    {
      id: 'notif-chave-4188',
      icone: 'chave',
      titulo: 'Retire a chave no balcão',
      texto: 'Sala M01 · restam 10 minutos da tolerância de 15 min. Reserva R-4188.',
      quando: 'há 3 min',
      naoLida: true,
    },
    {
      id: 'notif-confirmada-4190',
      icone: 'confirmado',
      titulo: 'Reserva confirmada',
      texto: 'Sala G04 · confirmada para hoje. Reserva R-4190.',
      quando: 'há 12 min',
      naoLida: true,
    },
    {
      id: 'notif-advertencia-4151',
      icone: 'alerta',
      titulo: 'Advertência registrada',
      texto: 'Não comparecimento à reserva R-4151.',
      quando: 'ontem',
      naoLida: false,
    },
  ];

  let temporizadorAviso = null;

  /* ----- Armazenamento seguro (localStorage com fallback em sessionStorage) ----- */
  function lerArmazenamento(chave) {
    try {
      const valorLocal = localStorage.getItem(chave);
      if (valorLocal !== null) return valorLocal;
    } catch {
      /* Ignora se localStorage estiver indisponível */
    }
    try {
      return sessionStorage.getItem(chave);
    } catch {
      return null;
    }
  }

  function salvarArmazenamento(chave, valor) {
    try {
      localStorage.setItem(chave, valor);
    } catch {
      /* Ignora se localStorage estiver indisponível */
    }
    try {
      sessionStorage.setItem(chave, valor);
    } catch {
      /* Ignora se sessionStorage estiver indisponível */
    }
  }

  function removerArmazenamento(chave) {
    try {
      localStorage.removeItem(chave);
    } catch {
      /* Ignora se localStorage estiver indisponível */
    }
    try {
      sessionStorage.removeItem(chave);
    } catch {
      /* Ignora se sessionStorage estiver indisponível */
    }
  }

  /* ----- Utilidades gerais ----- */
  const porId = (id) => document.getElementById(id);

  const doisDigitos = (numero) => String(numero).padStart(2, '0');

  function formatarDuracao(minutos) {
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const resto = minutos % 60;
    return `${horas}h${resto ? doisDigitos(resto) : ''}`;
  }

  /* ----- Sessão simulada ----- */
  function obterEmailUsuario() {
    return lerArmazenamento(CHAVE_EMAIL) || EMAIL_PADRAO;
  }

  function salvarEmailUsuario(email) {
    salvarArmazenamento(CHAVE_EMAIL, email);
  }

  function ehAtendente(email = obterEmailUsuario()) {
    return email.trim().toLowerCase() === EMAIL_BALCAO;
  }

  function chaveNotificacoesDoUsuario(email = obterEmailUsuario()) {
    return `${CHAVE_NOTIFICACOES_LIDAS}:${email.trim().toLowerCase()}`;
  }

  function limparSessao() {
    const chaveNotif = chaveNotificacoesDoUsuario();
    removerArmazenamento(CHAVE_EMAIL);
    removerArmazenamento(CHAVE_NOTIFICACOES_LIDAS);
    removerArmazenamento(chaveNotif);
  }

  function exigirLogin() {
    if (!lerArmazenamento(CHAVE_EMAIL)) {
      window.location.replace(ROTAS.login);
      return false;
    }
    return true;
  }

  function sairDaConta() {
    limparSessao();
    window.location.href = ROTAS.login;
  }

  /* ----- Navegação com parâmetros ----- */
  function criarLinkReserva({ tipo = null, hora = null } = {}) {
    const parametros = new URLSearchParams();
    if (tipo) parametros.set('tipo', tipo);
    if (hora !== null && hora !== undefined) parametros.set('hora', String(hora));
    const consulta = parametros.toString();
    const hash = location.hash === '#demo' ? '#demo' : '';
    return `${ROTAS.fazerReserva}${consulta ? '?' + consulta : ''}${hash}`;
  }

  /* ----- Relógio de Brasília (com suporte a #demo) ----- */
  function obterHorarioBase() {
    if (location.hash !== '#demo') {
      const partes = new Intl.DateTimeFormat('en-US', {
        timeZone: 'America/Sao_Paulo',
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
        hourCycle: 'h23',
      }).formatToParts(new Date());
      const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
      const diaSemana = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(valores.weekday);
      const minutos = (Number(valores.hour) % 24) * 60 + Number(valores.minute);
      const emDiaUtil = diaSemana >= 1 && diaSemana <= 5 && minutos >= 420 && minutos <= 1375;
      const noSabado = diaSemana === 6 && minutos >= 540 && minutos <= 775;
      if (emDiaUtil || noSabado) return { diaSemana, minutos, simulado: false };
    }
    return { diaSemana: 2, minutos: 905, simulado: true };
  }

  /* ----- Notificação temporária (toast) ----- */
  function mostrarNotificacao(mensagem, duracaoMs = 2800) {
    const aviso = porId('notificacao');
    if (!aviso) return;
    aviso.textContent = mensagem;
    aviso.classList.add('visivel');
    clearTimeout(temporizadorAviso);
    temporizadorAviso = setTimeout(() => aviso.classList.remove('visivel'), duracaoMs);
  }

  /* ----- Cabeçalho compartilhado (perfil e notificações) ----- */
  function iniciarCabecalho() {
    if (!exigirLogin()) {
      return { definirMenuPerfil: () => {}, definirPainelNotificacoes: () => {} };
    }

    const botaoPerfil = porId('botao-perfil');
    const menuPerfil = porId('menu-perfil');
    const botaoNotificacoes = porId('botao-notificacoes');
    const painelNotificacoes = porId('painel-notificacoes');
    const listaNotificacoes = porId('lista-notificacoes');
    const botaoMarcarLidas = porId('botao-marcar-lidas');
    const contadorNaoLidas = porId('contador-nao-lidas');

    const email = obterEmailUsuario();
    const chaveLidas = chaveNotificacoesDoUsuario(email);

    function carregarIdsLidas() {
      try {
        const salvo = lerArmazenamento(chaveLidas);
        const lista = salvo ? JSON.parse(salvo) : [];
        return Array.isArray(lista) ? lista : [];
      } catch {
        return [];
      }
    }

    function salvarIdsLidas(ids) {
      salvarArmazenamento(chaveLidas, JSON.stringify(ids));
    }

    const idsLidas = carregarIdsLidas();
    const notificacoes = notificacoesIniciais.map((item) => ({
      ...item,
      naoLida: item.naoLida && !idsLidas.includes(item.id),
    }));

    const inicial = email.charAt(0).toUpperCase();
    if (botaoPerfil) botaoPerfil.textContent = inicial;
    const textoEmailMenu = menuPerfil?.querySelector('p');
    if (textoEmailMenu) textoEmailMenu.textContent = email;

    if (menuPerfil && ehAtendente(email) && !menuPerfil.querySelector(`a[href="${ROTAS.balcao}"]`)) {
      const linkBalcao = document.createElement('a');
      linkBalcao.href = ROTAS.balcao;
      linkBalcao.textContent = 'Painel do balcão';
      const botaoSair = menuPerfil.querySelector('[data-acao="sair"]');
      if (botaoSair) menuPerfil.insertBefore(linkBalcao, botaoSair);
      else menuPerfil.appendChild(linkBalcao);
    }

    function definirMenuPerfil(aberto) {
      if (!menuPerfil || !botaoPerfil) return;
      menuPerfil.hidden = !aberto;
      botaoPerfil.setAttribute('aria-expanded', String(aberto));
    }

    function definirPainelNotificacoes(aberto) {
      if (!painelNotificacoes || !botaoNotificacoes) return;
      painelNotificacoes.hidden = !aberto;
      botaoNotificacoes.setAttribute('aria-expanded', String(aberto));
      if (!aberto) return;
      definirMenuPerfil(false);
      (botaoMarcarLidas?.disabled ? painelNotificacoes : botaoMarcarLidas)?.focus();
    }

    function renderizarNotificacoes() {
      if (!listaNotificacoes) return;
      const total = notificacoes.filter((item) => item.naoLida).length;
      listaNotificacoes.innerHTML = notificacoes
        .map(
          (item) =>
            '<li class="item-notificacao" data-nao-lida="' +
            item.naoLida +
            '">' +
            '<span class="icone-notificacao"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
            ICONES_NOTIFICACAO[item.icone] +
            '</svg></span>' +
            '<div><b>' +
            item.titulo +
            '</b>' +
            (item.naoLida ? '<span class="selo-nova">Nova</span>' : '') +
            '<p>' +
            item.texto +
            '</p><small>' +
            item.quando +
            '</small></div></li>',
        )
        .join('');

      if (botaoMarcarLidas) botaoMarcarLidas.disabled = !total;
      if (contadorNaoLidas) {
        contadorNaoLidas.textContent = total;
        contadorNaoLidas.hidden = !total;
      }
      if (botaoNotificacoes) {
        const sufixo = total ? `, ${total} ${total > 1 ? 'não lidas' : 'não lida'}` : '';
        botaoNotificacoes.setAttribute('aria-label', `Notificações${sufixo}`);
      }
    }

    botaoPerfil?.addEventListener('click', (evento) => {
      evento.stopPropagation();
      definirPainelNotificacoes(false);
      definirMenuPerfil(menuPerfil.hidden);
    });

    botaoNotificacoes?.addEventListener('click', () => {
      definirPainelNotificacoes(painelNotificacoes.hidden);
    });

    botaoMarcarLidas?.addEventListener('click', () => {
      notificacoes.forEach((item) => {
        item.naoLida = false;
      });
      salvarIdsLidas(notificacoes.map((item) => item.id));
      renderizarNotificacoes();
      painelNotificacoes?.focus();
    });

    document.querySelectorAll('[data-acao="sair"]').forEach((botao) => {
      botao.addEventListener('click', sairDaConta);
    });

    document.addEventListener('click', (evento) => {
      if (!evento.target.closest('.acoes-usuario')) definirMenuPerfil(false);
      if (!evento.target.closest('#painel-notificacoes, #botao-notificacoes')) {
        definirPainelNotificacoes(false);
      }
    });

    document.addEventListener('keydown', (evento) => {
      if (evento.key !== 'Escape') return;
      definirMenuPerfil(false);
      if (!painelNotificacoes || painelNotificacoes.hidden) return;
      definirPainelNotificacoes(false);
      botaoNotificacoes?.focus();
    });

    renderizarNotificacoes();

    return { definirMenuPerfil, definirPainelNotificacoes };
  }

  window.App = {
    ROTAS,
    porId,
    doisDigitos,
    formatarDuracao,
    obterEmailUsuario,
    salvarEmailUsuario,
    ehAtendente,
    exigirLogin,
    limparSessao,
    sairDaConta,
    criarLinkReserva,
    obterHorarioBase,
    mostrarNotificacao,
    iniciarCabecalho,
  };
})();
