# CircuITO

[Abrir o CircuITO](https://circuito.oficinaiot.com.br/)

Criado por **Wil**, um dos coordenadores do Fab Lab Livre SP.

Editor de placas e caixas para impressão 3D, arte e educação maker. Os alunos podem importar uma imagem, revisar trilhas, ajustar os furos e criar a caixa que usa a placa como tampa. A conversão e a geração de STL acontecem no próprio navegador.

## Desenvolvimento

Abra `dist/index.html` para usar o editor localmente. Os fontes editáveis permanecem em `dist/`. Com Node.js 18 ou superior, use `npm ci`, `npm test` e `npm run build` para testar e preparar a versão de publicação.

## Publicação

Este projeto é público. O GitHub Pages publica apenas a pasta `/docs` da branch `main`. Depois de editar o código em `dist/`, atualize a pasta de publicação com `npm run build` antes de enviar as alterações.

O domínio personalizado é `circuito.oficinaiot.com.br`. O registro CNAME aponta para `wilmariano.github.io`. Ao fazer uma cópia do projeto, remova o domínio original de `publicar.cjs` e de `docs/CNAME` ou substitua-o por um domínio seu.

A pasta pública inclui uma versão minificada do JavaScript sem mapas de código-fonte. Os arquivos que o navegador recebe podem ser salvos pelos visitantes. As licenças das bibliotecas e fontes estão em `vendor/`.

## Oficina

Abra **Exemplos** para experimentar a borboleta ou o LED. Na aba **Caixa**, revise o encaixe da placa, a janela para borne e os respiros. Use **Exportar STL** para baixar o kit de impressão. Revise as ligações físicas e as medidas antes da impressão. O editor não verifica o funcionamento elétrico.
