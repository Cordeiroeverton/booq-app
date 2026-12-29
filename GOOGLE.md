# booq. — Ativar o Google no Windows

O login usa Google Identity Services. Ele identifica a conta e o e-mail verificado. Não pede acesso às mensagens do Gmail. O app continua aceitando e-mail e senha.

## Atualizar o booq.

1. Pare o servidor no terminal com Ctrl + C. Faça uma cópia de segurança de library.sqlite fora do projeto.
2. Extraia a atualização na pasta booq-app que contém package.json. Mescle public e substitua os arquivos do pacote. Não apague a pasta public nem o banco de dados.
3. Abra o PowerShell nessa pasta e execute `npm.cmd ci` com o Node.js 24.

## Criar o ID do cliente

1. Entre em https://console.cloud.google.com/ e crie ou selecione um projeto para o booq.
2. Abra Google Auth Platform. Em Visão geral, clique em Começar se necessário. Informe o nome booq., o e-mail de suporte e o contato do desenvolvedor.
3. Em Público-alvo, escolha Externo para permitir contas Gmail pessoais. Durante os testes, adicione os e-mails de teste se essa opção aparecer. Não é necessário ativar a API do Gmail.
4. Acesse https://console.cloud.google.com/auth/clients e clique em Criar cliente. Selecione Aplicativo da Web e dê o nome booq local.
5. Em Origens JavaScript autorizadas, adicione separadamente `http://localhost` e `http://localhost:3000`. Não inclua barra final. O login abre em uma janela do Google, então deixe os URIs de redirecionamento vazios.
6. Clique em Criar e copie somente o ID do cliente que termina em .apps.googleusercontent.com. O booq. não precisa do segredo do cliente.

## Configurar e testar

Crie o arquivo .env ao lado de server.js no VS Code. Se ele já existir, preserve as outras linhas. Insira a linha abaixo com o ID real e salve.

```dotenv
GOOGLE_CLIENT_ID=COLE_O_ID_AQUI
```

Não envie .env ao GitHub. Execute `npm.cmd start` e abra http://localhost:3000 no navegador. Use Ctrl + F5, abra o perfil e escolha Continuar com Google. A primeira entrada cria uma estante vazia. As alterações do Google podem levar algum tempo para funcionar. Se o botão não aparecer, confira o ID, a origem, a porta, a conexão e as permissões de pop-up.

Se já usa esse e-mail no booq., entre primeiro com sua senha. Em Minha conta, selecione Continuar com Google e escolha a conta com o mesmo endereço. Depois de vincular, você pode usar qualquer um dos dois métodos. Para testar, saia e entre novamente com o Google.

Os dados continuam no SQLite local. A autenticação Google não transfere a biblioteca para a nuvem. O teste automatizado `node --test google.test.cjs` usa banco temporário em memória e respostas simuladas.
