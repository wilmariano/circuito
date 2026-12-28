# CircuITO

Criado por Wil, um dos coordenadores do Fab Lab Livre SP.

Editor de placas e caixas para impressão 3D, arte e educação maker. Os alunos podem importar uma imagem, revisar trilhas, ajustar os furos e criar a caixa que usa a placa como tampa. A conversão e a geração de STL acontecem no próprio navegador.

## Desenvolvimento

Abra `dist/index.html` para usar o editor localmente. Os fontes editáveis permanecem em `dist/`. Com Node.js 18 ou superior, use `npm ci`, `npm test` e `npm run build` para testar e preparar a versão de publicação.

## Publicação

Mantenha o repositório privado. Publique somente `docs/`. No GitHub Pages, caso o plano permita, selecione a branch principal e a pasta `/docs`. Em **Custom domain**, cadastre `circuito.oficinaiot.com.br`. O CNAME do provedor DNS deve apontar para `wilmariano.github.io`. Habilite **Enforce HTTPS** quando o certificado estiver disponível.

A pasta pública inclui uma versão minificada do JavaScript sem mapas de código-fonte. Os arquivos que o navegador recebe podem ser salvos pelos visitantes. As licenças das bibliotecas e fontes estão em `vendor/`.

## Oficina

Abra **Exemplos** para experimentar a borboleta ou o LED. Na aba **Caixa**, revise o encaixe da placa, a janela para borne e os respiros. Use **Exportar STL** para baixar o kit de impressão. Revise as ligações físicas e as medidas antes da impressão. O editor não verifica o funcionamento elétrico.
