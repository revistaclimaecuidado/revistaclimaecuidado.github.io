# Revista PET-Saúde Clima: versão para o GitHub Pages

Cópia separada do site. O site do Netlify (revistaclimaecuidado.netlify.app) continua igual e não depende desta pasta.

## O que muda em relação ao Netlify
- **Ler a edição (páginas virando):** uma publicação automática do GitHub copia o PDF de cada edição da planilha para dentro do site (pasta `pdf/`). Ela roda a cada 3 horas, e também na hora, pelo botão "Run workflow" na aba Actions do repositório.
- **Baixar PDF:** baixa direto do Google Drive, sem abrir a página do Drive.
- **Prévia no WhatsApp com a capa:** a mesma publicação cria uma página `edicao/N/` para cada edição, com título, resumo e capa.
- **Edição recém-publicada:** aparece no site na hora (a planilha é lida ao vivo). O leitor com páginas virando e a prévia com capa ficam prontos na próxima publicação automática; até lá, o leitor oferece "Ler no Google Drive".

## Como colocar no ar
1. Criar uma conta em github.com.
2. Criar um repositório **público** (ex.: `revista`). O site fica em `https://SEU-USUARIO.github.io/revista/`.
3. Enviar todos os arquivos desta pasta, inclusive a pasta `.github` (ou pedir ao Claude para enviar).
4. Em Settings > Pages, em "Source", escolher **GitHub Actions**.

Observação: o GitHub pausa publicações automáticas de repositórios sem nenhuma mudança por 60 dias. Se acontecer, ele avisa por e-mail; basta clicar em "Enable workflow" na aba Actions.
