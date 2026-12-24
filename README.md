# booq.

Use Node.js 24. Na pasta extraída, execute `npm ci` e depois `npm start`. Abra http://localhost:3000. O servidor usa a variável PORT ou a porta 3000.

O ícone de perfil abre o cadastro e o login. A demonstração fica no navegador. Cada conta começa vazia. A senha é protegida com scrypt. O app não envia mensagens de verificação ou recuperação de senha.

## Celular e tablet

Para conectar dispositivos, hospede o servidor em uma única instância com HTTPS e disco persistente. Proteja e faça backup de library.sqlite, criado na pasta do projeto. Não exponha essa pasta como conteúdo estático. No Android, abra o endereço no Chrome e escolha Instalar aplicativo ou Adicionar à tela inicial. No iOS, use o Safari, Compartilhar e Adicionar à Tela de Início. É necessário acesso à rede. Atualize a página para receber mudanças de outro aparelho.

## Registro

Use o relógio na leitura atual, inicie e encerre a sessão e informe a página final. O cronômetro em andamento fica no aparelho até o registro. A porcentagem diária é convertida em páginas inteiras. Para áudio use a paginação de uma edição equivalente. Lance sessões em ordem de data. Cadastrar como lido atribui as páginas restantes à data de conclusão. A primeira meta de livros do ano aparece no painel.

O ISBN consulta exemplos locais, Google Books e Open Library. As capas de demonstração vêm da Open Library e pertencem aos respectivos titulares. Confira direitos antes de distribuir. Logotipo e ilustração em SVG, fonte DM Sans e ícones Lucide.

## Teste

Com servidor local de teste ativo e Chromium em /usr/bin/chromium, execute `npm test`. Cria uma conta fictícia e grava capturas nas larguras de 390 e 1360 pixels.

## Hospedar no Render

[Configurar no Render](https://render.com/deploy?repo=https://github.com/Cordeiroeverton/booq-app)

Conecte a conta do GitHub e revise o orçamento antes de confirmar. O Blueprint usa um serviço Starter pago e disco persistente de 1 GB. O servidor grava em `/var/data/library.sqlite` conforme a variável DB_PATH. Mantenha o disco e faça backups. O endereço de verificação é `/health`.

O comando `npm ci` instala as dependências e recria os arquivos binários em public a partir dos pacotes e de images.json.
