import { useState } from 'react';
import { Dialog } from '../components';
import { useApp } from '../context';

export function About() {
  const { reset, volatile } = useApp();
  const [confirming, setConfirming] = useState(false);
  return (
    <div className="narrow prose">
      <div className="heading">
        <h1>Sobre</h1>
        <p>
          Uma ideia para acompanhar a autorização de pontos de vacinação do setor privado e social num único sítio.
        </p>
      </div>

      <h2>O que é simulado</h2>
      <ul>
        <li>Todos os pontos, pessoas e n.º de cédula são inventados.</li>
        <li>Não há início de sessão. "Ver como" faz de conta que entrou com outro perfil.</li>
        <li>Os dados ficam só neste aparelho. O que fizer aqui não é visto por mais ninguém.</li>
        <li>Não há notificações, e dos anexos fica apenas o nome do ficheiro.</li>
        <li>O acesso à plataforma concedido pela SPMS não liga a nenhum sistema real.</li>
      </ul>
      {volatile && <p className="late">Este navegador não deixa guardar: as alterações perdem-se ao fechar a página.</p>}

      <h2>Notas legais (Portaria n.º 114/2024/1)</h2>
      <ul>
        <li>
          A autorização é dada pela ULS, por protocolo válido por 2 anos e renovável automaticamente, salvo manifestação em
          contrário.
        </li>
        <li>
          Por isso, a vistoria de renovação aos 2 anos usada neste protótipo é{' '}
          <strong>uma hipótese a validar com a equipa</strong>, não uma regra apresentada como lei.
        </li>
        <li>Cabe à DGS manter atualizada a lista nacional de pontos de vacinação.</li>
        <li>A checklist de vistoria é ilustrativa e deve ser substituída pela oficial.</li>
      </ul>
      <p className="meta">Este protótipo não é um produto de nenhuma entidade pública.</p>

      <h2>Recomeçar</h2>
      <p>Apaga o que foi feito neste aparelho, incluindo rascunhos, e volta aos dados de exemplo com datas a partir de hoje.</p>
      <button type="button" className="button secondary" onClick={() => setConfirming(true)}>
        Repor dados de exemplo
      </button>

      {confirming && (
        <Dialog title="Repor dados de exemplo?" onClose={() => setConfirming(false)}>
          {(close) => (
            <>
              <p>Perdem-se os pedidos e as alterações que fez aqui.</p>
              <div className="row-buttons">
                <button
                  type="button"
                  className="button"
                  onClick={async () => {
                    await reset();
                    setConfirming(false);
                  }}
                >
                  Repor
                </button>
                <button type="button" className="button quiet" onClick={close}>
                  Cancelar
                </button>
              </div>
            </>
          )}
        </Dialog>
      )}
    </div>
  );
}
