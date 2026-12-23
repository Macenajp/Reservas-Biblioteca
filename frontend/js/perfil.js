(() => {
  const { porId, obterEmailUsuario, ehAtendente, iniciarCabecalho } = window.App;

  iniciarCabecalho();

  const email = obterEmailUsuario();
  const inicial = email.charAt(0).toUpperCase();
  const perfil = ehAtendente(email) ? 'Atendente do balcão' : 'Aluno';

  porId('avatar-grande').textContent = inicial;
  porId('perfil-email-cabecalho').textContent = email;
  porId('perfil-email-dados').textContent = email;
  porId('perfil-etiqueta').textContent = perfil;
  porId('perfil-acesso').textContent = perfil;
})();
