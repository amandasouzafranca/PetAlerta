import React, { useState, useEffect } from 'react';
import { MapContainer, TileLayer, Marker, Popup, useMapEvents, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import './App.css';
import L from 'leaflet';
import { createClient } from '@supabase/supabase-js';
const SUPABASE_URL = "https://xklcyelnjdqxmkytbzii.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhrbGN5ZWxuamRxeG1reXRiemlpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk4ODkwNTQsImV4cCI6MjA5NTQ2NTA1NH0.QpEx7Gw_5bE0raUI_iUgaxKDJvSQ0IWMhmt_-eOlCyI";
const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

let DefaultIcon = L.icon({
    iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-icon.png',
    shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.7.1/images/marker-shadow.png',
    iconSize: [25, 41],
    iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;
function App() {
  const [centroMapa, setCentroMapa] = useState([-23.5505, -46.6333]);
  const [pets, setPets] = useState([
    { 
      id: 1, 
      nome: "Mel", 
      status: "Perdido", 
      local: "Bairro Centro", 
      contato: "(11) 99999-9999", 
      fotos: ["https://placedog.net/500", "https://placedog.net/504"],
      acessorios: "Coleira rosa com pingente de ossinho",
      caracteristicas: "Muito dócil, manca de leve a patinha traseira esquerda.",
      lat: -23.5505, 
      lng: -46.6333 
    }
  ]);

  const [nome, setNome] = useState('');
  const [status, setStatus] = useState('Perdido');
  const [local, setLocal] = useState('');
  const [contato, setContato] = useState('');
  const [acessorios, setAcessorios] = useState('');
  const [caracteristicas, setCaracteristicas] = useState('');
  
  // NOVO: Array que vai guardar os arquivos de imagem convertidos
  const [fotosCarregadas, setFotosCarregadas] = useState([]);
  const [coordenadasSelecionadas, setCoordenadasSelecionadas] = useState(null);

  function MudançaDeCentro() {
    const mapa = useMap();
    useEffect(() => {
      mapa.setView(centroMapa, mapa.getZoom());
    }, [centroMapa]);
    return null;
  }
  // 1. ADICIONE ESTE ESTADO NO TOPO (junto com os outros states)
  const [carregando, setCarregando] = useState(true);

  // 2. COLE ESTA FUNÇÃO COMPLETA AQUI DENTRO DO APP:
  const buscarPetsDoBanco = async () => {
    try {
      setCarregando(true);
      const { data, error } = await supabase
        .from('pets')
        .select('*')
        .order('created_at', { ascending: false }); // Traz os mais recentes primeiro

      if (error) throw error;
      setPets(data || []);
    } catch (erro) {
      console.error("Erro ao buscar dados do Supabase:", erro.message);
    } finally {
      setCarregando(false);
    }
  };

  function CliqueNoMapa() {
    useMapEvents({
      click(e) {
        setCoordenadasSelecionadas([e.latlng.lat, e.latlng.lng]);
      },
    });
    return coordenadasSelecionadas ? <Marker position={coordenadasSelecionadas} /> : null;
  }

  const capturarLocalizacaoUsuario = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (posicao) => {
        const { latitude, longitude } = posicao.coords;
        setCentroMapa([latitude, longitude]);
        setCoordenadasSelecionadas([latitude, longitude]);
      },
      (erro) => console.error(erro),
      { enableHighAccuracy: true }
    );
  };

  useEffect(() => {
    capturarLocalizacaoUsuario();
    buscarPetsDoBanco();
  }, []);

  // NOVA FUNÇÃO: Abre o seletor do dispositivo, lê os arquivos e limita em 4 fotos
  const lidarComSelecaoDeFotos = (e) => {
    const arquivos = Array.from(e.target.files);
    
    // Validação de limite máximo
    if (fotosCarregadas.length + arquivos.length > 4) {
      alert("Você pode enviar no máximo 4 fotos por alerta!");
      return;
    }

    arquivos.forEach(arquivo => {
      const leitor = new FileReader();
      
      // Quando o navegador terminar de ler o arquivo do dispositivo, salva no estado
      leitor.onloadend = () => {
        setFotosCarregadas(dadosAnteriores => [...dadosAnteriores, leitor.result]);
      };
      
      leitor.readAsDataURL(arquivo); // Transforma o arquivo em uma URL interna (Base64)
    });
  };

  // NOVA FUNÇÃO: Permite apagar uma foto antes de publicar se o usuário errar
  const removerFotoPrevia = (indexParaRemover) => {
    setFotosCarregadas(fotosCarregadas.filter((_, index) => index !== indexParaRemover));
  };

 const lidarComCadastro = async (e) => {
    e.preventDefault();
    
    // Alerta de teste 1: O botão foi clicado?
    console.log("Clique no botão detectado!");

    if (!coordenadasSelecionadas) {
      alert("❌ Erro: Por favor, selecione um local clicando no mapa antes de enviar!");
      return;
    }
    if (!nome || !local || !contato) {
      alert("❌ Erro: Por favor, preencha os campos obrigatórios (Nome, Local e Contato).");
      return;
    }

    console.log("Dados validados com sucesso! Tentando enviar para o Supabase...");

    const fotosFinais = fotosCarregadas.length > 0 ? fotosCarregadas : ["https://placedog.net/502"];

    const novoPet = {
      nome,
      status,
      local,
      contato,
      acessorios: acessorios || "Nenhum informado",
      caracteristicas: caracteristicas || "Nenhuma informada",
      fotos: fotosFinais,
      lat: coordenadasSelecionadas[0],
      lng: coordenadasSelecionadas[1]
    };

    try {
      // Insere na tabela 'pets' do Supabase
      const { error } = await supabase.from('pets').insert([novoPet]);
      
      if (error) throw error;

      alert("✨ Alerta publicado com sucesso na nuvem!");
      
      // Limpa o formulário
      setNome('');
      setLocal('');
      setContato('');
      setAcessorios('');
      setCaracteristicas('');
      setFotosCarregadas([]);
      setCoordenadasSelecionadas(null);
      buscarPetsDoBanco();

    } catch (erro) {
      // Alerta de teste 2: O banco de dados recusou?
      alert("❌ Erro do Banco de Dados: " + erro.message);
      console.error(erro);
    }
  };

  return (
    <div className="container">
      <header className="app-header">
        <div className="logo-area">
          <span className="logo-emoji">🐾</span>
          <h1>PetAlerta</h1>
        </div>
        <p>Criando correntes de amor para proteger nossos peludinhos.</p>
      </header>

      <section className="secao-mapa">
        <h2 className="titulo-fofinho">🗺️ Mapa de Patinhas</h2>
        <p className="instrucao-mapa">Toque no mapa para indicar onde o amiguinho foi visto.</p>
        
        <button type="button" className="botao-gps" onClick={capturarLocalizacaoUsuario}>
          📍 Centralizar em mim
        </button>

        <div className="mapa-container">
          <MapContainer center={centroMapa} zoom={15} scrollWheelZoom={false} style={{ height: '100%', width: '100%' }}>
            <TileLayer attribution='&copy; OpenStreetMap' url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />
            <MudançaDeCentro />
            <CliqueNoMapa />

            {pets.map(pet => (
              <Marker key={pet.id} position={[pet.lat, pet.lng]}>
                <Popup>
                  <div className="popup-fofinho">
                    <strong>{pet.nome}</strong> ({pet.status})<br/>
                    🧸 {pet.acessorios}
                  </div>
                </Popup>
              </Marker>
            ))}
          </MapContainer>
        </div>
      </section>

      <section className="secao-cadastro">
        <h2 className="titulo-fofinho">✍️ Registrar Alerta</h2>
        <form onSubmit={lidarComCadastro} className="formulario">
          <div className="campo-grupo-linha">
            <input type="text" placeholder="Nome ou descrição" value={nome} onChange={(e) => setNome(e.target.value)} />
            <select value={status} onChange={(e) => setStatus(e.target.value)} className="select-fofinho">
              <option value="Perdido">Perdido 💔</option>
              <option value="Encontrado">Encontrado 💚</option>
            </select>
          </div>

          <input type="text" placeholder="Bairro, rua ou ponto de referência" value={local} onChange={(e) => setLocal(e.target.value)} />
          <input type="text" placeholder="Telefone / WhatsApp de contato" value={contato} onChange={(e) => setContato(e.target.value)} />
          <input type="text" placeholder="Acessórios (Ex: Coleira vermelha)" value={acessorios} onChange={(e) => setAcessorios(e.target.value)} />
          <textarea placeholder="Características marcantes..." value={caracteristicas} onChange={(e) => setCaracteristicas(e.target.value)} className="textarea-fofinho"></textarea>
          
          {/* NOVO SELETOR DE ARQUIVOS REAL DO DISPOSITIVO */}
          <div className="container-fotos-upload">
            <label className="botao-upload-estilizado">
              📸 Escolher fotos do dispositivo ({fotosCarregadas.length}/4)
              <input 
                type="file" 
                accept="image/*" 
                multiple 
                onChange={lidarComSelecaoDeFotos} 
                disabled={fotosCarregadas.length >= 4}
              />
            </label>

            {/* Miniaturas de visualização prévia das fotos escolhidas */}
            {fotosCarregadas.length > 0 && (
              <div className="miniaturas-preview">
                {fotosCarregadas.map((urlBase64, index) => (
                  <div key={index} className="item-miniatura">
                    <img src={urlBase64} alt="Previa" />
                    <button type="button" className="botao-remover-foto" onClick={() => removerFotoPrevia(index)}>×</button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className={`status-coordenada ${coordenadasSelecionadas ? 'sucesso' : 'pendente'}`}>
            {coordenadasSelecionadas ? '✨ Local marcado com sucesso!' : '📍 Por favor, marque o local no mapa acima.'}
          </p>

          <button type="submit" className="botao-enviar-fofinho">🐾 Publicar Alerta Comunitário</button>
        </form>
      </section>

      <main className="feed">
        <h2 className="titulo-fofinho">📢 Últimos Alertas Cadastrados</h2>
        {pets.map(pet => (
          <div key={pet.id} className="card-pet-moderno">
            <div className={`galeria-fotos quantidade-${pet.fotos.length}`}>
              {pet.fotos.map((url, i) => (
                <img key={i} src={url} alt={`${pet.nome}-${i}`} className="foto-galeria-item" />
              ))}
            </div>

            <div className="info-pet-moderno">
              <span className={`badge-fofinha ${pet.status.toLowerCase()}`}>{pet.status}</span>
              <h3>{pet.nome}</h3>
              <p className="detalhe-item"><strong>📍 Visto em:</strong> {pet.local}</p>
              <p className="detalhe-item"><strong>🧸 Acessórios:</strong> {pet.acessorios}</p>
              <p className="detalhe-item"><strong>✨ Traços:</strong> {pet.caracteristicas}</p>
              
              <div className="container-contato-acao">
                <a href={`tel:${pet.contato}`} className="botao-ligar">📞 Entrar em Contato ({pet.contato})</a>
              </div>
            </div>
          </div>
        ))}
      </main>
    </div>
  );
}

export default App;