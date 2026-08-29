import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { SparePart, SparePartCategory, SparePartCondition } from '../types';
import { 
  Search, 
  Plus, 
  Trash2, 
  Edit2, 
  Wrench, 
  Tag, 
  Settings, 
  Briefcase, 
  Layers, 
  X, 
  Check, 
  DollarSign,
  TrendingUp,
  SlidersHorizontal,
  PackageCheck,
  UploadCloud,
  FileSpreadsheet,
  AlertCircle,
  Download
} from 'lucide-react';
import { formatCurrency } from '../utils';

const SEED_CATALOG: Omit<SparePart, 'id' | 'createdAt'>[] = [
  // Washers
  { name: 'Agitador Completo Brastemp/Consul', category: 'washer', marketPrice: 85, brand: 'Brastemp/Consul', code: 'AG-001', description: 'Agitador de 8 caneluras compatível com lavadoras Brastemp e Consul.', stock: 15 },
  { name: 'Eletrobomba de Drenagem Universal', category: 'washer', marketPrice: 45, brand: 'Emicol', code: 'EB-012', description: 'Eletrobomba universal 110V/220V para drenagem de água.', stock: 20 },
  { name: 'Placa de Potência Brastemp Ative 11kg', category: 'washer', marketPrice: 180, brand: 'CP Placas', code: 'PL-B11', description: 'Placa de potência substituta de alta durabilidade.', stock: 8 },
  { name: 'Retentor do Tanque Sabó Brastemp', category: 'washer', marketPrice: 32, brand: 'Sabó', code: 'RT-302', description: 'Retentor original Sabó para evitar vazamento no motor.', stock: 25 },
  { name: 'Rolamento SKF 6006 Blindado', category: 'washer', marketPrice: 25, brand: 'SKF', code: 'RL-606', description: 'Rolamento blindado de alta precisão para mecânica de lavadora.', stock: 30 },
  { name: 'Pressostato Linear Consul', category: 'washer', marketPrice: 75, brand: 'Consul', code: 'PR-CSL', description: 'Sensor de nível de água eletrônico.', stock: 12 },
  { name: 'Atuador de Freio Brastemp/Consul', category: 'washer', marketPrice: 60, brand: 'Emicol', code: 'AT-BRC', description: 'Atuador mecânico de frenagem do motor.', stock: 14 },
  
  // Refrigerators
  { name: 'Termostato Geladeira Brastemp Duplex', category: 'refrigerator', marketPrice: 55, brand: 'Robertshaw', code: 'TR-REF', description: 'Controle de temperatura analógico duplex.', stock: 10 },
  { name: 'Motor Compressor Embraco 1/5 HP R134a', category: 'refrigerator', marketPrice: 380, brand: 'Embraco', code: 'MP-134', description: 'Compressor hermético original para geladeiras.', stock: 5 },
  { name: 'Sensor de Temperatura 10k fujikoki', category: 'refrigerator', marketPrice: 18, brand: 'Fujikoki', code: 'SS-10K', description: 'Sensor de temperatura e degelo de 10 Kohm.', stock: 40 },
  { name: 'Bimetal de Degelo Brastemp Frost Free', category: 'refrigerator', marketPrice: 42, brand: 'Brastemp', code: 'BM-DEG', description: 'Bimetal térmico para proteção do ciclo de degelo.', stock: 15 },
  { name: 'Relé de Partida + Protetor Térmico', category: 'refrigerator', marketPrice: 35, brand: 'Universal', code: 'RL-PTC', description: 'Conjunto relé PTC mais protetor térmico 1/4 a 1/10 HP.', stock: 22 },
  
  // Air Conditioning
  { name: 'Placa Universal de Ar Split', category: 'air_conditioning', marketPrice: 110, brand: 'QD-U03A', code: 'AC-UNI', description: 'Kit placa universal para ar condicionado split com controle.', stock: 6 },
  { name: 'Capacitor de Partida 35uF 450V', category: 'air_conditioning', marketPrice: 38, brand: 'Epcos', code: 'CP-035', description: 'Capacitor de marcha óleo alumínio para compressor.', stock: 18 },
  { name: 'Motor Ventilador Condensadora 12k BTU', category: 'air_conditioning', marketPrice: 160, brand: 'Electrolux', code: 'MV-CON', description: 'Motor do ventilador da unidade condensadora externa.', stock: 4 },
  { name: 'Sensor de Degelo Split 10K', category: 'air_conditioning', marketPrice: 22, brand: 'Springer Midea', code: 'SS-AC1', description: 'Sensor de poço metálico de 10K para evaporadora.', stock: 35 },
  
  // Freezers
  { name: 'Termostato Dupla Ação Freezer', category: 'freezer', marketPrice: 68, brand: 'Robertshaw', code: 'TR-FRZ', description: 'Termostato dupla ação (congelamento e resfriamento).', stock: 12 },
  { name: 'Compressor Tecumseh 1/3 HP R134a', category: 'freezer', marketPrice: 450, brand: 'Tecumseh', code: 'CP-13H', description: 'Compressor para freezer horizontal ou expositor vertical.', stock: 3 },
  { name: 'Borracha Canaleta Freezer Horizontal', category: 'freezer', marketPrice: 40, brand: 'Ilpea', code: 'BR-FRZ', description: 'Gaxeta perfil borracha imantada por metro.', stock: 15 },
  
  // Components
  { name: 'Fita Isolante 3M Imperial', category: 'component', marketPrice: 12, brand: '3M', code: 'FT-ISO', description: 'Fita adesiva isolante de PVC antichama 20m.', stock: 50 },
  { name: 'Fluido Refrigerante R134a (750g)', category: 'component', marketPrice: 65, brand: 'Dupont', code: 'FL-134', description: 'Lata de gás refrigerante ecológica original.', stock: 25 },
  { name: 'Solda Prata Foscoper (Vareta)', category: 'component', marketPrice: 18, brand: 'Harris', code: 'SL-PRT', description: 'Vareta de soldagem foscoper para tubos de cobre.', stock: 30 },
  { name: 'Pasta Térmica Branca Implastec', category: 'component', marketPrice: 15, brand: 'Implastec', code: 'PS-TRM', description: 'Pasta térmica para montagem de módulos de potência.', stock: 12 },
  
  // Labor
  { name: 'Visita Técnica Diagnóstico', category: 'labor', marketPrice: 80, brand: 'Serviço', code: 'SV-VIS', description: 'Taxa de deslocamento e diagnóstico técnico presencial.', stock: 9999 },
  { name: 'Higienização de Ar Condicionado Split', category: 'labor', marketPrice: 150, brand: 'Serviço', code: 'SV-HIG', description: 'Limpeza interna e bactericida da evaporadora e filtros.', stock: 9999 },
  { name: 'Carga de Gás Refrigerante Geladeira', category: 'labor', marketPrice: 220, brand: 'Serviço', code: 'SV-GAS', description: 'Limpeza do sistema, vácuo e recarga do fluido refrigerante.', stock: 9999 },
  { name: 'Troca de Compressor de Geladeira', category: 'labor', marketPrice: 250, brand: 'Serviço', code: 'SV-CMP', description: 'Mão de obra para solda, vácuo e instalação de compressor novo.', stock: 9999 },
  { name: 'Mecânica Completa Máquina de Lavar', category: 'labor', marketPrice: 300, brand: 'Serviço', code: 'SV-MEC', description: 'Substituição do kit mecânico (eixo, rolamentos, retentor).', stock: 9999 }
];

interface SparePartsProps {
  parts: SparePart[];
  onAddPart: (part: Omit<SparePart, 'id' | 'createdAt'> & { id?: string }) => void;
  onUpdatePart: (part: SparePart) => void;
  onDeletePart: (id: string) => void;
  onShowNotification: (msg: string, type: 'success' | 'error') => void;
}

export default function SpareParts({
  parts,
  onAddPart,
  onUpdatePart,
  onDeletePart,
  onShowNotification,
}: SparePartsProps) {
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingPart, setEditingPart] = useState<SparePart | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<SparePartCategory | 'all'>('all');
  const [selectedCondition, setSelectedCondition] = useState<SparePartCondition | 'all'>('all');
  const [filterLowStock, setFilterLowStock] = useState(false);
  const [partToDelete, setPartToDelete] = useState<string | null>(null);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [resetConfirmText, setResetConfirmText] = useState('');

  // Form states
  const [name, setName] = useState('');
  const [category, setCategory] = useState<SparePartCategory>('washer');
  const [marketPrice, setMarketPrice] = useState('');
  const [brand, setBrand] = useState('');
  const [code, setCode] = useState('');
  const [description, setDescription] = useState('');
  const [stock, setStock] = useState('0');
  const [condition, setCondition] = useState<SparePartCondition>('new');
  const [isImporting, setIsImporting] = useState(false);

  // Excel Import States
  const [isXlsxModalOpen, setIsXlsxModalOpen] = useState(false);
  const [dragActive, setDragActive] = useState(false);
  const [xlsxFile, setXlsxFile] = useState<File | null>(null);
  const [xlsxParsedItems, setXlsxParsedItems] = useState<(Omit<SparePart, 'id' | 'createdAt'> & { id?: string; error?: string; status?: 'new' | 'update' | 'skip' })[]>([]);
  const [isXlsxImporting, setIsXlsxImporting] = useState(false);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const extension = file.name.split('.').pop()?.toLowerCase();
      if (extension === 'xlsx' || extension === 'xls') {
        handleXlsxFileChange(file);
      } else {
        onShowNotification('Por favor, envie um arquivo Excel (.xlsx ou .xls).', 'error');
      }
    }
  };

  const handleXlsxFileChange = (file: File) => {
    setXlsxFile(file);
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const data = new Uint8Array(e.target?.result as ArrayBuffer);
        const workbook = XLSX.read(data, { type: 'array' });
        const firstSheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[firstSheetName];
        
        const json = XLSX.utils.sheet_to_json<any>(worksheet);
        
        if (!json || json.length === 0) {
          onShowNotification('A planilha parece estar vazia.', 'error');
          return;
        }

        const mappedItems = json.map((row, index) => {
          const getValue = (keys: string[]): any => {
            const rowKeys = Object.keys(row);
            for (const rk of rowKeys) {
              const normalizedRowKey = rk.toLowerCase().trim().replace(/[\s\-_]/g, '');
              for (const key of keys) {
                const normalizedKey = key.toLowerCase().trim().replace(/[\s\-_]/g, '');
                if (normalizedRowKey === normalizedKey || normalizedRowKey.includes(normalizedKey)) {
                  return row[rk];
                }
              }
            }
            return undefined;
          };

          const rawName = getValue(['nome', 'name', 'peca', 'peça', 'item', 'artigo']);
          const rawPrice = getValue(['preco', 'preço', 'valor', 'price', 'marketprice', 'custo', 'venda']);
          const rawCategory = getValue(['categoria', 'category', 'tipo', 'type', 'grupo', 'equipamento']);
          const rawCode = getValue(['codigo', 'código', 'sku', 'code', 'referencia', 'referência', 'ref']);
          const rawBrand = getValue(['marca', 'brand', 'fabricante', 'manufacturer']);
          const rawStock = getValue(['estoque', 'stock', 'quantidade', 'qtd', 'quantity', 'quant']);
          const rawDesc = getValue(['descricao', 'descrição', 'description', 'obs', 'detalhes', 'info']);
          const rawCondition = getValue(['condicao', 'condição', 'estado', 'condition']);

          if (!rawName) {
            return {
              name: `Linha ${index + 2} (Sem Nome)`,
              category: 'component' as SparePartCategory,
              marketPrice: 0,
              error: 'O nome da peça é obrigatório.'
            };
          }

          let price = 0;
          if (rawPrice !== undefined) {
            if (typeof rawPrice === 'number') {
              price = rawPrice;
            } else {
              price = parseFloat(String(rawPrice).replace(/[^\d.,]/g, '').replace(',', '.'));
            }
          }
          if (isNaN(price) || price < 0) {
            price = 0;
          }

          let stockNum = 0;
          if (rawStock !== undefined) {
            if (typeof rawStock === 'number') {
              stockNum = rawStock;
            } else {
              stockNum = parseInt(String(rawStock).replace(/[^\d]/g, ''), 10);
            }
          }
          if (isNaN(stockNum) || stockNum < 0) {
            stockNum = 5;
          }

          let cat: SparePartCategory = 'component';
          if (rawCategory) {
            const catStr = String(rawCategory).toLowerCase();
            if (catStr.includes('lavadora') || catStr.includes('maq') || catStr.includes('lavar') || catStr.includes('washer') || catStr.includes('roupa')) {
              cat = 'washer';
            } else if (catStr.includes('geladeira') || catStr.includes('refrig') || catStr.includes('refrigerator') || catStr.includes('gel')) {
              cat = 'refrigerator';
            } else if (catStr.includes('ar') || catStr.includes('condicionado') || catStr.includes('split') || catStr.includes('clima') || catStr.includes('air')) {
              cat = 'air_conditioning';
            } else if (catStr.includes('freezer') || catStr.includes('congelador')) {
              cat = 'freezer';
            } else if (catStr.includes('servico') || catStr.includes('serviço') || catStr.includes('mao') || catStr.includes('mão') || catStr.includes('labor') || catStr.includes('visita')) {
              cat = 'labor';
            }
          } else {
            const nameLower = String(rawName).toLowerCase();
            const laborKeywords = ['instalac', 'limpeza', 'mão', 'mao', 'serviço', 'servico', 'higienizac', 'visita', 'taxa', 'conserto', 'troca', 'reparo', 'carga', 'solda', 'manutencao', 'manutenção', 'assistencia', 'assistência'];
            const washerKeywords = ['lavadora', 'brastemp', 'consul', 'electrolux', 'maquina', 'agitador', 'retentor', 'rolamento', 'pressostato', 'placa', 'atuador', 'eixo', 'correia', 'bomba', 'eletrobomba'];
            const refrigeratorKeywords = ['geladeira', 'refrigerador', 'combi', 'bimetal', 'evaporador', 'fusivel', 'compressor', 'gás', 'gas', 'termostato', 'motor'];
            const acKeywords = ['ar condicionado', 'split', 'btu', 'evaporadora', 'condensadora', 'dreno', 'suporte'];
            const freezerKeywords = ['freezer', 'congelador'];

            if (laborKeywords.some(kw => nameLower.includes(kw))) {
              cat = 'labor';
            } else if (acKeywords.some(kw => nameLower.includes(kw))) {
              cat = 'air_conditioning';
            } else if (washerKeywords.some(kw => nameLower.includes(kw))) {
              cat = 'washer';
            } else if (refrigeratorKeywords.some(kw => nameLower.includes(kw))) {
              cat = 'refrigerator';
            } else if (freezerKeywords.some(kw => nameLower.includes(kw))) {
              cat = 'freezer';
            }
          }

          const normName = String(rawName).toLowerCase().trim();
          const normCode = rawCode ? String(rawCode).toLowerCase().trim() : '';
          
          let existingPart = parts.find(p => {
            const codeMatch = normCode && p.code && p.code.toLowerCase().trim() === normCode;
            const nameMatch = p.name.toLowerCase().trim() === normName;
            return codeMatch || nameMatch;
          });

          let cond: SparePartCondition = 'new';
          if (rawCondition) {
            const condStr = String(rawCondition).toLowerCase().trim();
            if (condStr.includes('recondic') || condStr.includes('rec') || condStr.includes('remanufaturad') || condStr.includes('consertad')) {
              cond = 'reconditioned';
            } else if (condStr.includes('usad') || condStr.includes('seminov') || condStr.includes('retirad') || condStr.includes('second')) {
              cond = 'used';
            }
          }

          return {
            id: existingPart?.id,
            name: String(rawName).trim(),
            category: cat,
            marketPrice: price,
            code: rawCode ? String(rawCode).trim() : undefined,
            brand: rawBrand ? String(rawBrand).trim() : undefined,
            stock: stockNum,
            description: rawDesc ? String(rawDesc).trim() : undefined,
            condition: cond,
            status: (existingPart ? 'update' : 'new') as 'new' | 'update' | 'skip'
          };
        });

        setXlsxParsedItems(mappedItems);
        onShowNotification(`${mappedItems.length} itens lidos do arquivo Excel!`, 'success');
      } catch (error) {
        console.error(error);
        onShowNotification('Erro ao processar arquivo Excel. Verifique se o formato é válido.', 'error');
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const downloadTemplate = () => {
    const data = [
      {
        "Nome": "Placa de Potência Brastemp 12kg",
        "Categoria": "Lavadora",
        "Preço": 185.90,
        "Código (SKU)": "PL-BRS12",
        "Marca": "CP Placas",
        "Estoque": 10,
        "Condição": "Nova",
        "Descrição": "Placa de potência de reposição compatível com Brastemp Ative 12kg"
      },
      {
        "Nome": "Termostato Geladeira Duplex",
        "Categoria": "Geladeira",
        "Preço": 65.00,
        "Código (SKU)": "TR-DUP",
        "Marca": "Robertshaw",
        "Estoque": 15,
        "Condição": "Recondicionada",
        "Descrição": "Termostato para controle de temperatura"
      },
      {
        "Nome": "Higienização Completa Ar Split 12k",
        "Categoria": "Mão de Obra",
        "Preço": 150.00,
        "Código (SKU)": "SV-HIG12",
        "Marca": "Serviço",
        "Estoque": 9999,
        "Condição": "Nova",
        "Descrição": "Serviço técnico de limpeza com bactericida"
      }
    ];
    
    const worksheet = XLSX.utils.json_to_sheet(data);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Peças e Serviços");
    XLSX.writeFile(workbook, "modelo_importacao_pecas.xlsx");
    onShowNotification('Modelo Excel baixado com sucesso!', 'success');
  };

  const handleXlsxImportSubmit = async () => {
    if (xlsxParsedItems.length === 0) {
      onShowNotification('Nenhuma peça para importar.', 'error');
      return;
    }

    setIsXlsxImporting(true);
    let addedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;

    try {
      const timestamp = Date.now();
      for (let i = 0; i < xlsxParsedItems.length; i++) {
        const item = xlsxParsedItems[i];
        if (item.error) {
          skippedCount++;
          continue;
        }

        if (item.status === 'skip') {
          skippedCount++;
          continue;
        }

        const cleanPart: Omit<SparePart, 'id' | 'createdAt'> = {
          name: item.name,
          category: item.category,
          marketPrice: item.marketPrice,
          code: item.code,
          brand: item.brand,
          stock: item.stock,
          description: item.description,
          condition: item.condition,
        };

        if (item.status === 'update' && item.id) {
          const original = parts.find(p => p.id === item.id);
          if (original) {
            await onUpdatePart({
              ...original,
              ...cleanPart,
            });
            updatedCount++;
          }
        } else {
          const uniqueId = `part-xlsx-${timestamp}-${i}-${Math.floor(1000 + Math.random() * 9000)}`;
          await onAddPart({
            ...cleanPart,
            id: uniqueId
          });
          addedCount++;
        }
      }

      onShowNotification(`Sucesso! Importadas: ${addedCount}, Atualizadas: ${updatedCount}, Ignoradas: ${skippedCount}`, 'success');
      setIsXlsxModalOpen(false);
      setXlsxFile(null);
      setXlsxParsedItems([]);
    } catch (err) {
      console.error(err);
      onShowNotification('Ocorreu um erro durante a importação.', 'error');
    } finally {
      setIsXlsxImporting(false);
    }
  };

  const handleImportSeedCatalog = async () => {
    setIsImporting(true);
    const existingCodes = new Set(parts.map(p => (p.code || '').toLowerCase().trim()));
    const existingNames = new Set(parts.map(p => p.name.toLowerCase().trim()));

    const itemsToImport = SEED_CATALOG.filter(item => {
      const codeMatch = item.code && existingCodes.has(item.code.toLowerCase().trim());
      const nameMatch = existingNames.has(item.name.toLowerCase().trim());
      return !codeMatch && !nameMatch;
    });

    if (itemsToImport.length === 0) {
      onShowNotification('Todos os itens do catálogo padrão já existem no seu Banco de Peças.', 'error');
      setIsImporting(false);
      return;
    }

    try {
      const timestamp = Date.now();
      for (let i = 0; i < itemsToImport.length; i++) {
        const item = itemsToImport[i];
        const uniqueId = `part-seed-${timestamp}-${i}-${Math.floor(1000 + Math.random() * 9000)}`;
        await onAddPart({
          ...item,
          id: uniqueId
        });
      }
      onShowNotification(`Sucesso! ${itemsToImport.length} itens e serviços importados para o Banco de Peças.`, 'success');
    } catch (error) {
      console.error(error);
      onShowNotification('Houve um erro ao importar o catálogo.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  // Open form for adding new part
  const handleOpenAdd = () => {
    setEditingPart(null);
    setName('');
    setCategory('washer');
    setMarketPrice('');
    setBrand('');
    setCode('');
    setDescription('');
    setStock('5'); // Default starting stock of 5
    setCondition('new');
    setIsFormOpen(true);
  };

  // Open form for editing a part
  const handleOpenEdit = (part: SparePart) => {
    setEditingPart(part);
    setName(part.name);
    setCategory(part.category);
    setMarketPrice(part.marketPrice.toString());
    setBrand(part.brand || '');
    setCode(part.code || '');
    setDescription(part.description || '');
    setStock((part.stock ?? 0).toString());
    setCondition(part.condition || 'new');
    setIsFormOpen(true);
  };

  // Handle form submission
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      onShowNotification('O nome da peça é obrigatório.', 'error');
      return;
    }

    const parsedPrice = parseFloat(marketPrice.replace(',', '.'));
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      onShowNotification('Por favor, informe um preço de mercado válido.', 'error');
      return;
    }

    const parsedStock = parseInt(stock) || 0;
    const trimmedCode = code.trim();

    if (editingPart) {
      if (trimmedCode) {
        const isDuplicateCode = parts.some(
          (p) => p.id !== editingPart.id && p.code && p.code.toLowerCase().trim() === trimmedCode.toLowerCase()
        );
        if (isDuplicateCode) {
          onShowNotification(`Erro: Já existe uma peça cadastrada com o código "${trimmedCode}".`, 'error');
          return;
        }
      }

      onUpdatePart({
        ...editingPart,
        name: name.trim(),
        category,
        marketPrice: parsedPrice,
        brand: brand.trim() || undefined,
        code: trimmedCode || undefined,
        description: description.trim() || undefined,
        stock: parsedStock,
        condition: category === 'labor' ? undefined : condition,
      });
      onShowNotification('Peça atualizada com sucesso!', 'success');
    } else {
      if (trimmedCode) {
        const isDuplicateCode = parts.some(
          (p) => p.code && p.code.toLowerCase().trim() === trimmedCode.toLowerCase()
        );
        if (isDuplicateCode) {
          onShowNotification(`Erro: Já existe uma peça cadastrada com o código "${trimmedCode}".`, 'error');
          return;
        }
      }

      onAddPart({
        name: name.trim(),
        category,
        marketPrice: parsedPrice,
        brand: brand.trim() || undefined,
        code: trimmedCode || undefined,
        description: description.trim() || undefined,
        stock: parsedStock,
        condition: category === 'labor' ? undefined : condition,
      });
      onShowNotification('Nova peça cadastrada com sucesso!', 'success');
    }

    setIsFormOpen(false);
  };

  // Confirm and delete part
  const handleDeleteConfirm = (id: string) => {
    onDeletePart(id);
    setPartToDelete(null);
    onShowNotification('Peça removida com sucesso!', 'success');
  };

  // Category metadata helpers
  const categoryLabels: Record<SparePartCategory, string> = {
    washer: 'Lavadora',
    refrigerator: 'Geladeira',
    air_conditioning: 'Ar Condicionado',
    freezer: 'Freezer',
    component: 'Componente',
    labor: 'Mão de Obra / Serviço',
  };

  const categoryColors: Record<SparePartCategory, { bg: string; text: string; border: string }> = {
    washer: { bg: 'bg-blue-50', text: 'text-blue-700', border: 'border-blue-100' },
    refrigerator: { bg: 'bg-emerald-50', text: 'text-emerald-700', border: 'border-emerald-100' },
    air_conditioning: { bg: 'bg-sky-50', text: 'text-sky-700', border: 'border-sky-100' },
    freezer: { bg: 'bg-indigo-50', text: 'text-indigo-700', border: 'border-indigo-100' },
    component: { bg: 'bg-purple-50', text: 'text-purple-700', border: 'border-purple-100' },
    labor: { bg: 'bg-amber-50', text: 'text-amber-700', border: 'border-amber-100' },
  };

  // Quick Inline Price Editing
  const [inlineEditingId, setInlineEditingId] = useState<string | null>(null);
  const [inlinePriceVal, setInlinePriceVal] = useState('');

  const startInlinePriceEdit = (part: SparePart) => {
    setInlineEditingId(part.id);
    setInlinePriceVal(part.marketPrice.toString());
  };

  const saveInlinePriceEdit = (part: SparePart) => {
    const parsedPrice = parseFloat(inlinePriceVal.replace(',', '.'));
    if (isNaN(parsedPrice) || parsedPrice < 0) {
      onShowNotification('Preço inválido.', 'error');
      return;
    }
    onUpdatePart({
      ...part,
      marketPrice: parsedPrice,
    });
    setInlineEditingId(null);
    onShowNotification(`Preço de "${part.name}" atualizado para ${formatCurrency(parsedPrice)}`, 'success');
  };

  // Export inventory to Excel (.xlsx)
  const handleExportToXlsx = () => {
    if (filteredParts.length === 0) {
      onShowNotification('Não há itens para exportar na listagem atual.', 'error');
      return;
    }

    try {
      const dataToExport = filteredParts.map(part => ({
        "Nome/Descrição": part.name,
        "Categoria": categoryLabels[part.category] || part.category,
        "Condição": part.category === 'labor' ? 'N/A (Serviço)' : (part.condition === 'reconditioned' ? 'Recondicionada' : part.condition === 'used' ? 'Usada' : 'Nova'),
        "Preço Unitário (R$)": part.marketPrice,
        "Código (SKU)": part.code || 'Sem Código',
        "Marca/Fabricante": part.brand || 'Sem Marca',
        "Quantidade em Estoque": part.category === 'labor' ? 'Ilimitado (Serviço)' : (part.stock ?? 0),
        "Especificação/Compatibilidade": part.description || ''
      }));

      const worksheet = XLSX.utils.json_to_sheet(dataToExport);
      
      // Auto-fit columns helper
      const maxLens = Object.keys(dataToExport[0]).map(key => {
        let maxLen = key.length;
        dataToExport.forEach(row => {
          const val = String((row as any)[key] || '');
          if (val.length > maxLen) maxLen = val.length;
        });
        return { wch: maxLen + 3 };
      });
      worksheet['!cols'] = maxLens;

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Banco de Peças");
      
      // Filename with timestamp
      const dateStr = new Date().toISOString().split('T')[0];
      XLSX.writeFile(workbook, `catalogo_pecas_${dateStr}.xlsx`);
      onShowNotification('Catálogo exportado para Excel com sucesso!', 'success');
    } catch (error) {
      console.error(error);
      onShowNotification('Ocorreu um erro ao exportar para Excel.', 'error');
    }
  };

  // Reset entire parts database
  const handleResetDatabase = async () => {
    if (resetConfirmText !== 'DELETAR') {
      onShowNotification('Digite "DELETAR" para confirmar a limpeza total.', 'error');
      return;
    }

    try {
      setIsImporting(true);
      // Delete all parts one-by-one or via loop calling onDeletePart
      for (const p of parts) {
        await onDeletePart(p.id);
      }
      onShowNotification('Banco de peças resetado com sucesso!', 'success');
      setIsResetConfirmOpen(false);
      setResetConfirmText('');
    } catch (err) {
      console.error(err);
      onShowNotification('Erro ao resetar banco de dados.', 'error');
    } finally {
      setIsImporting(false);
    }
  };

  // Filtering
  const filteredParts = parts.filter((part) => {
    const matchesSearch = 
      part.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      (part.brand && part.brand.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (part.code && part.code.toLowerCase().includes(searchTerm.toLowerCase())) ||
      (part.description && part.description.toLowerCase().includes(searchTerm.toLowerCase()));
      
    const matchesCategory = selectedCategory === 'all' || part.category === selectedCategory;

    const matchesCondition = selectedCondition === 'all' || part.condition === selectedCondition;

    const matchesLowStock = !filterLowStock || (part.category !== 'labor' && (part.stock ?? 0) <= 2);

    return matchesSearch && matchesCategory && matchesCondition && matchesLowStock;
  });

  // Calculate statistics
  const stats = {
    total: parts.length,
    washer: parts.filter(p => p.category === 'washer').length,
    refrigerator: parts.filter(p => p.category === 'refrigerator').length,
    airConditioning: parts.filter(p => p.category === 'air_conditioning').length,
    freezer: parts.filter(p => p.category === 'freezer').length,
    component: parts.filter(p => p.category === 'component').length,
    labor: parts.filter(p => p.category === 'labor').length,
    avgPrice: parts.length > 0 ? parts.reduce((sum, p) => sum + p.marketPrice, 0) / parts.length : 0,
    
    // New statistical insights
    lowStockCount: parts.filter(p => p.category !== 'labor' && (p.stock ?? 0) <= 2).length,
    totalStockValue: parts.reduce((sum, p) => p.category === 'labor' ? sum : sum + (p.marketPrice * (p.stock ?? 0)), 0),
    newParts: parts.filter(p => p.category !== 'labor' && (p.condition === 'new' || !p.condition)).length,
    reconditionedParts: parts.filter(p => p.category !== 'labor' && p.condition === 'reconditioned').length,
    usedParts: parts.filter(p => p.category !== 'labor' && p.condition === 'used').length,
  };

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Header section */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-6 rounded-2xl border border-gray-200/80 shadow-sm">
        <div className="flex items-center space-x-3.5">
          <div className="p-3 bg-blue-50 text-blue-600 rounded-xl">
            <Wrench className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-gray-800 tracking-tight">Banco de Peças</h2>
            <p className="text-xs text-gray-400">Gerenciamento de reposição e preços de mercado de lavadoras, geladeiras, ar condicionado e freezeres.</p>
          </div>
        </div>
        {!isFormOpen && (
          <div className="flex flex-wrap gap-2 w-full sm:w-auto justify-end">
            <button
              onClick={handleImportSeedCatalog}
              disabled={isImporting}
              className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-amber-500 hover:bg-amber-600 active:scale-95 disabled:opacity-55 text-white text-[11px] font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <PackageCheck className={`w-3.5 h-3.5 ${isImporting ? 'animate-spin' : 'animate-pulse'}`} />
              <span>{isImporting ? 'Importando...' : 'Catálogo Padrão'}</span>
            </button>
            <button
              onClick={() => setIsXlsxModalOpen(true)}
              className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-[11px] font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Importar (.xlsx)</span>
            </button>
            <button
              onClick={handleExportToXlsx}
              className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-indigo-600 hover:bg-indigo-700 active:scale-95 text-white text-[11px] font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar (.xlsx)</span>
            </button>
            <button
              onClick={handleOpenAdd}
              className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 active:scale-95 text-white text-[11px] font-bold rounded-xl shadow-xs transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Cadastrar Peça</span>
            </button>
            <button
              onClick={() => setIsResetConfirmOpen(true)}
              disabled={isImporting || parts.length === 0}
              className="flex items-center justify-center space-x-1.5 px-3 py-2 bg-red-50 hover:bg-red-100 border border-red-200 active:scale-95 disabled:opacity-40 text-red-700 text-[11px] font-bold rounded-xl transition-all cursor-pointer"
              title="Apagar todo o estoque"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Zerar Tudo</span>
            </button>
          </div>
        )}
      </div>

      {/* Stats Board */}
      <div className="space-y-3">
        {/* Row 1: Category counters */}
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-blue-500 uppercase tracking-wider">Lavadoras</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.washer}</div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-emerald-500 uppercase tracking-wider">Geladeiras</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.refrigerator}</div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-sky-500 uppercase tracking-wider">Ar Condic.</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.airConditioning}</div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-indigo-500 uppercase tracking-wider">Freezeres</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.freezer}</div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-purple-500 uppercase tracking-wider">Componentes</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.component}</div>
          </div>
          <div className="bg-white p-3 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-amber-500 uppercase tracking-wider">Mão de Obra</div>
            <div className="text-base font-extrabold text-gray-800 mt-0.5">{stats.labor}</div>
          </div>
        </div>

        {/* Row 2: Inventory health & financial values */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="bg-slate-900 text-white p-3.5 rounded-xl shadow-xs flex justify-between items-center">
            <div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Patrimônio em Peças</div>
              <div className="text-lg font-extrabold mt-0.5">{formatCurrency(stats.totalStockValue)}</div>
            </div>
            <div className="p-2 bg-slate-800 rounded-lg text-emerald-400">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 shadow-xs flex justify-between items-center">
            <div>
              <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Estoque Crítico (≤ 2)</div>
              <div className="text-lg font-extrabold text-gray-800 mt-0.5">{stats.lowStockCount}</div>
            </div>
            {stats.lowStockCount > 0 ? (
              <span className="flex h-2.5 w-2.5 relative">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-red-500"></span>
              </span>
            ) : (
              <div className="p-1.5 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-bold">Ok</div>
            )}
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 shadow-xs">
            <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1">Qualidade do Estoque</div>
            <div className="flex gap-2">
              <span className="text-[10px] font-semibold text-emerald-600 bg-emerald-50 px-1.5 py-0.5 rounded-md">
                {stats.newParts} Novas
              </span>
              <span className="text-[10px] font-semibold text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded-md">
                {stats.reconditionedParts} Rec.
              </span>
              <span className="text-[10px] font-semibold text-purple-600 bg-purple-50 px-1.5 py-0.5 rounded-md">
                {stats.usedParts} Usadas
              </span>
            </div>
          </div>

          <div className="bg-white p-3.5 rounded-xl border border-gray-200/80 shadow-xs flex justify-between items-center">
            <div>
              <div className="text-[9px] font-bold text-slate-400 uppercase tracking-wider">Média de Preços</div>
              <div className="text-base font-extrabold text-gray-800 mt-0.5">{formatCurrency(stats.avgPrice)}</div>
            </div>
            <div className="text-[10px] text-gray-400 font-medium">
              {stats.total} total
            </div>
          </div>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      {partToDelete && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white p-6 rounded-2xl max-w-sm w-full border border-gray-100 shadow-xl space-y-4">
            <div className="flex items-center space-x-3 text-red-600">
              <Trash2 className="w-5 h-5 shrink-0" />
              <h3 className="font-bold text-gray-800 text-sm">Excluir Peça</h3>
            </div>
            <p className="text-xs text-gray-500">Tem certeza que deseja remover esta peça do seu banco de dados? Esta ação não pode ser desfeita.</p>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                onClick={() => setPartToDelete(null)}
                className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={() => handleDeleteConfirm(partToDelete)}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
              >
                Confirmar Exclusão
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset Entire Database Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4 backdrop-blur-xs">
          <div className="bg-white p-6 rounded-2xl max-w-sm w-full border border-gray-100 shadow-xl space-y-4 animate-fade-in">
            <div className="flex items-center space-x-3 text-red-600">
              <AlertCircle className="w-5 h-5 shrink-0" />
              <h3 className="font-bold text-gray-800 text-sm">Limpeza Total do Estoque</h3>
            </div>
            <p className="text-xs text-gray-500 leading-relaxed">
              Você está prestes a <span className="font-bold text-red-600">APAGAR ABSOLUTAMENTE TODAS</span> as {parts.length} peças cadastradas do sistema. Esta ação não pode ser desfeita.
            </p>
            <div className="space-y-1.5">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider">
                Para prosseguir, digite <span className="text-red-600 font-extrabold select-all">DELETAR</span> abaixo:
              </label>
              <input
                type="text"
                placeholder="Digite DELETAR para confirmar"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                className="w-full bg-gray-50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-red-500 focus:border-red-500 focus:outline-none transition-all font-mono font-bold text-center uppercase tracking-widest text-red-700"
              />
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  setIsResetConfirmOpen(false);
                  setResetConfirmText('');
                }}
                className="px-3 py-1.5 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleResetDatabase}
                disabled={resetConfirmText !== 'DELETAR' || isImporting}
                className="px-3 py-1.5 bg-red-600 hover:bg-red-700 disabled:opacity-40 disabled:cursor-not-allowed text-white rounded-lg text-xs font-bold transition-all cursor-pointer"
              >
                Apagar Tudo Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Form Modal */}
      {isFormOpen && (
        <form onSubmit={handleSubmit} className="bg-white p-6 rounded-2xl border border-gray-200 shadow-md space-y-5">
          <div className="flex items-center justify-between pb-3 border-b border-gray-100">
            <div className="flex items-center space-x-2">
              <div className="p-2 bg-blue-50 text-blue-600 rounded-lg">
                <Wrench className="w-4 h-4" />
              </div>
              <h3 className="font-bold text-gray-800 text-sm">
                {editingPart ? 'Editar Peça de Reposição' : 'Cadastrar Nova Peça'}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="p-1 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Nome da Peça <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ex: Placa de Potência Completa 12kg"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Equipamento / Categoria <span className="text-red-500">*</span>
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SparePartCategory)}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer"
              >
                <option value="washer">Lavadora (Máquina de Lavar)</option>
                <option value="refrigerator">Geladeira (Refrigerador)</option>
                <option value="air_conditioning">Ar Condicionado</option>
                <option value="freezer">Freezer</option>
                <option value="component">Componente Geral</option>
                <option value="labor">Mão de Obra / Serviço</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Preço de Mercado (R$) <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={marketPrice}
                onChange={(e) => setMarketPrice(e.target.value)}
                placeholder="Ex: 189.90"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Marca / Fabricante
              </label>
              <input
                type="text"
                value={brand}
                onChange={(e) => setBrand(e.target.value)}
                placeholder="Ex: Brastemp, Electrolux, Embraco"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Código / SKU (Opcional)
              </label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Ex: PL-LAV12-01"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Quantidade em Estoque <span className="text-red-500">*</span>
              </label>
              <input
                type="number"
                min="0"
                required
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="Ex: 5"
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all font-bold font-mono"
              />
            </div>

            {category !== 'labor' ? (
              <div>
                <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                  Estado / Condição <span className="text-red-500">*</span>
                </label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as SparePartCondition)}
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all cursor-pointer font-medium text-gray-700"
                >
                  <option value="new">Nova (Zero KM)</option>
                  <option value="reconditioned">Recondicionada</option>
                  <option value="used">Usada</option>
                </select>
              </div>
            ) : (
              <div className="hidden sm:block"></div>
            )}

            <div className="sm:col-span-2">
              <label className="block text-[10px] font-bold text-gray-400 uppercase tracking-wider mb-1">
                Descrição & Compatibilidade (Opcional)
              </label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ex: Compatível com modelos Brastemp Ative BWG11 e BWH11. 110V/220V."
                rows={3}
                className="w-full bg-gray-50/50 border border-gray-200 rounded-lg px-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all resize-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={() => setIsFormOpen(false)}
              className="px-4 py-2 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-lg text-gray-700 text-xs font-semibold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-xs font-semibold transition-all shadow-sm cursor-pointer active:scale-95"
            >
              {editingPart ? 'Salvar Alterações' : 'Confirmar Cadastro'}
            </button>
          </div>
        </form>
      )}

      {/* Filter and listings */}
      {!isFormOpen && (
        <div className="space-y-4">
          {/* Controls Panel */}
          <div className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm space-y-3.5">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              {/* Search Input */}
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-3 pointer-events-none" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Buscar por nome, marca, código ou compatibilidade..."
                  className="w-full bg-gray-50/50 border border-gray-200 rounded-lg pl-10 pr-3 py-2 text-xs focus:bg-white focus:ring-1 focus:ring-blue-500 focus:border-blue-500 focus:outline-none transition-all shadow-xs"
                />
              </div>

              {/* Category Quick Filter Selectors */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar scrollbar-none py-1 px-0.5 sm:px-0 sm:py-0 sm:flex-wrap w-full lg:w-auto max-w-full touch-pan-x overscroll-contain">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('all')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'all'
                      ? 'bg-slate-900 border-slate-900 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Todos
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('washer')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'washer'
                      ? 'bg-blue-600 border-blue-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Lavadoras
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('refrigerator')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'refrigerator'
                      ? 'bg-emerald-600 border-emerald-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Geladeiras
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('air_conditioning')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'air_conditioning'
                      ? 'bg-sky-600 border-sky-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Ar Condicionado
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('freezer')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'freezer'
                      ? 'bg-indigo-600 border-indigo-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Freezeres
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('component')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'component'
                      ? 'bg-purple-600 border-purple-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Componentes
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('labor')}
                  className={`shrink-0 min-h-[34px] flex items-center justify-center px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer whitespace-nowrap active:scale-95 ${
                    selectedCategory === 'labor'
                      ? 'bg-amber-600 border-amber-600 text-white shadow-xs'
                      : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300 hover:bg-gray-50'
                  }`}
                >
                  Mão de Obra / Serviços
                </button>
              </div>
            </div>

            {/* Row 2: Condition filter and Low Stock filter */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-gray-100">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Filtrar por Estado:</span>
                <button
                  onClick={() => setSelectedCondition('all')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${
                    selectedCondition === 'all'
                      ? 'bg-slate-100 border-slate-300 text-slate-800 font-bold'
                      : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  Todas
                </button>
                <button
                  onClick={() => setSelectedCondition('new')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${
                    selectedCondition === 'new'
                      ? 'bg-emerald-50 border-emerald-300 text-emerald-800 font-bold'
                      : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  Novas
                </button>
                <button
                  onClick={() => setSelectedCondition('reconditioned')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${
                    selectedCondition === 'reconditioned'
                      ? 'bg-amber-50 border-amber-300 text-amber-800 font-bold'
                      : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  Recondicionadas
                </button>
                <button
                  onClick={() => setSelectedCondition('used')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-all cursor-pointer ${
                    selectedCondition === 'used'
                      ? 'bg-purple-50 border-purple-300 text-purple-800 font-bold'
                      : 'bg-white border-gray-200 text-gray-400 hover:border-gray-300'
                  }`}
                >
                  Usadas
                </button>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setFilterLowStock(!filterLowStock)}
                  className={`flex items-center space-x-1.5 px-3 py-1 rounded-lg text-xs font-semibold border transition-all cursor-pointer ${
                    filterLowStock
                      ? 'bg-red-50 border-red-200 text-red-700 font-bold'
                      : 'bg-white border-gray-200 text-gray-500 hover:border-gray-300'
                  }`}
                >
                  <AlertCircle className={`w-3.5 h-3.5 ${filterLowStock ? 'text-red-600 animate-pulse' : 'text-gray-400'}`} />
                  <span>Apenas Estoque Crítico (≤ 2)</span>
                </button>
              </div>
            </div>
          </div>

          {/* List display */}
          {filteredParts.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-12 text-center animate-fade-in">
              <PackageCheck className="w-12 h-12 text-gray-300 mx-auto mb-4" />
              <h4 className="text-gray-800 font-bold text-xs">Nenhuma peça encontrada</h4>
              <p className="text-[11px] text-gray-400 mt-1">
                {searchTerm 
                  ? 'Sua busca não retornou resultados. Experimente utilizar outros termos ou filtre por outra categoria.' 
                  : 'Nenhuma peça cadastrada nesta categoria. Clique em "Cadastrar Peça" para começar a abastecer seu banco de dados.'}
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredParts.map((part) => {
                const colors = categoryColors[part.category];
                return (
                  <div
                    key={part.id}
                    className="bg-white p-4 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between hover:shadow transition-shadow"
                  >
                    <div className="space-y-3">
                      {/* Badge category and actions row */}
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${colors.bg} ${colors.text} ${colors.border}`}>
                            {categoryLabels[part.category]}
                          </span>
                          {part.category !== 'labor' && (
                            <span className={`px-2 py-0.5 rounded text-[9px] font-bold border uppercase tracking-wider ${
                              part.condition === 'reconditioned' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                              part.condition === 'used' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                              'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            }`}>
                              {part.condition === 'reconditioned' ? 'Recondic.' : part.condition === 'used' ? 'Usada' : 'Nova'}
                            </span>
                          )}
                        </div>
                        
                        <div className="flex items-center space-x-1.5">
                          <button
                            onClick={() => handleOpenEdit(part)}
                            className="p-1 hover:bg-slate-50 text-slate-400 hover:text-slate-600 rounded transition-colors cursor-pointer"
                            title="Editar Peça"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => setPartToDelete(part.id)}
                            className="p-1 hover:bg-red-50 text-red-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                            title="Remover Peça"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* Title & Brand & Code */}
                      <div>
                        <h4 className="font-bold text-gray-800 text-xs line-clamp-2 leading-snug">{part.name}</h4>
                        <div className="flex flex-wrap items-center gap-x-2 mt-1.5 text-[10px] font-mono text-gray-400 font-bold uppercase">
                          {part.brand && <span>MARCA: {part.brand}</span>}
                          {part.brand && part.code && <span>•</span>}
                          {part.code && <span>CÓD/SKU: {part.code}</span>}
                        </div>
                        
                        {/* Stock Level Display */}
                        <div className="mt-2.5 flex items-center gap-1.5">
                          <span className="text-[9px] font-bold text-gray-400 uppercase tracking-wider">Estoque Atual:</span>
                          {(part.stock ?? 0) > 5 ? (
                            <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold bg-emerald-50 text-emerald-700 border border-emerald-100 font-mono">
                              {part.stock} UN
                            </span>
                          ) : (part.stock ?? 0) > 0 ? (
                            <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold bg-amber-50 text-amber-700 border border-amber-100 font-mono">
                              {part.stock} UN (BAIXO)
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md text-[9px] font-extrabold bg-rose-50 text-rose-700 border border-rose-100 font-mono flex items-center gap-0.5">
                              ⚠️ INDISPONÍVEL
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Description / Compatibility */}
                      {part.description && (
                        <p className="text-[10px] text-gray-500 bg-slate-50/50 p-2.5 rounded-lg border border-slate-100 line-clamp-3 leading-relaxed">
                          {part.description}
                        </p>
                      )}
                    </div>

                    {/* Market price section - Alterable right on card */}
                    <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between bg-slate-50/20 -mx-4 -mb-4 px-4 py-3 rounded-b-xl">
                      <div className="text-[10px] font-bold text-gray-400 uppercase tracking-wider">Preço de Mercado</div>
                      
                      {inlineEditingId === part.id ? (
                        <div className="flex items-center space-x-1">
                          <div className="relative">
                            <span className="absolute left-2 top-1.5 text-[9px] text-gray-400 font-bold">R$</span>
                            <input
                              type="text"
                              value={inlinePriceVal}
                              onChange={(e) => setInlinePriceVal(e.target.value)}
                              className="w-20 bg-white border border-blue-500 rounded px-1 py-0.5 text-xs text-right pl-6 font-semibold focus:outline-none focus:ring-1 focus:ring-blue-500"
                              autoFocus
                            />
                          </div>
                          <button
                            onClick={() => saveInlinePriceEdit(part)}
                            className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded cursor-pointer transition-all active:scale-90"
                            title="Salvar preço"
                          >
                            <Check className="w-3 h-3" />
                          </button>
                          <button
                            onClick={() => setInlineEditingId(null)}
                            className="p-1.5 bg-gray-100 hover:bg-gray-200 text-gray-400 rounded cursor-pointer transition-all"
                            title="Cancelar"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ) : (
                        <div className="flex items-center space-x-2">
                          <span className="text-xs font-extrabold text-blue-600">
                            {formatCurrency(part.marketPrice)}
                          </span>
                          <button
                            onClick={() => startInlinePriceEdit(part)}
                            className="p-1 hover:bg-blue-50 text-blue-500 rounded transition-colors cursor-pointer"
                            title="Alterar preço rápido"
                          >
                            <Edit2 className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* XLSX Spreadsheet Import Modal */}
      {isXlsxModalOpen && (
        <div className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4 backdrop-blur-xs overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-4xl w-full border border-gray-100 shadow-2xl flex flex-col max-h-[90vh] animate-fade-in">
            {/* Header */}
            <div className="flex items-center justify-between p-5 border-b border-gray-100 shrink-0">
              <div className="flex items-center space-x-2.5">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-xl">
                  <FileSpreadsheet className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="font-bold text-gray-800 text-sm">Importar Peças via Planilha Excel</h3>
                  <p className="text-[10px] text-gray-400">Adicione ou atualize várias peças e serviços em lote enviando um arquivo .xlsx ou .xls</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsXlsxModalOpen(false);
                  setXlsxFile(null);
                  setXlsxParsedItems([]);
                }}
                className="p-1.5 hover:bg-gray-100 rounded-full text-gray-400 hover:text-gray-600 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1 min-h-0">
              {/* Top info and instructions */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                <div className="md:col-span-8 bg-slate-50 p-4 rounded-xl border border-slate-100 space-y-3">
                  <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-emerald-500" /> Como organizar sua planilha:
                  </h4>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    O sistema é inteligente e mapeia as colunas automaticamente (mesmo com nomes ligeiramente diferentes). Certifique-se de que sua planilha possui as seguintes colunas ou termos semelhantes:
                  </p>
                  <div className="grid grid-cols-2 gap-3 text-[11px] text-slate-600">
                    <div>
                      <span className="font-bold text-slate-700">📌 Nome</span> <span className="text-red-500 font-bold">*</span> (Obrigatório)
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">💵 Preço / Valor</span> <span className="text-red-500 font-bold">*</span> (Obrigatório)
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">⚙️ Categoria</span> (Lavadora, Geladeira, Ar Split, etc.)
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">🏷️ Marca / Fabricante</span> (Ex: Brastemp, Electrolux)
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">📦 Estoque / Qtd</span> (Opcional, padrão: 5)
                    </div>
                    <div>
                      <span className="font-bold text-slate-700">🔢 Código / SKU</span> (Código de referência interno)
                    </div>
                  </div>
                </div>

                <div className="md:col-span-4 bg-emerald-50/40 p-4 rounded-xl border border-emerald-100 flex flex-col justify-between space-y-3">
                  <div>
                    <h4 className="text-xs font-bold text-emerald-800">Modelo Pronto</h4>
                    <p className="text-[11px] text-emerald-700 leading-normal mt-1">
                      Precisa de ajuda? Baixe o nosso modelo pré-configurado com exemplos prontos para preencher.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={downloadTemplate}
                    className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white text-xs font-bold rounded-lg shadow-xs transition-all cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Baixar Modelo Excel</span>
                  </button>
                </div>
              </div>

              {/* Drag and Drop Zone */}
              <div 
                onDragEnter={handleDrag} 
                onDragOver={handleDrag} 
                onDragLeave={handleDrag} 
                onDrop={handleDrop}
                className={`border-2 border-dashed rounded-xl p-8 flex flex-col items-center justify-center transition-all relative ${
                  dragActive ? 'border-emerald-500 bg-emerald-50/30' : 'border-slate-200 hover:border-emerald-400 bg-white'
                }`}
              >
                <input
                  type="file"
                  id="xlsx-file-upload"
                  accept=".xlsx, .xls"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      handleXlsxFileChange(e.target.files[0]);
                    }
                  }}
                  className="hidden"
                />
                <label 
                  htmlFor="xlsx-file-upload" 
                  className="flex flex-col items-center justify-center cursor-pointer text-center space-y-2 w-full"
                >
                  <div className="p-3 bg-emerald-50 text-emerald-600 rounded-full">
                    <UploadCloud className="w-6 h-6 animate-bounce" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-slate-700">
                      Arraste e solte o seu arquivo Excel aqui, ou <span className="text-emerald-600 hover:underline">clique para procurar</span>
                    </p>
                    <p className="text-[10px] text-slate-400 mt-1">Suporta formatos .xlsx e .xls</p>
                  </div>
                </label>

                {xlsxFile && (
                  <div className="mt-4 bg-emerald-50 text-emerald-800 text-[11px] font-semibold px-3 py-1.5 rounded-lg border border-emerald-100 flex items-center gap-2">
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
                    <span>Arquivo selecionado: <strong className="font-mono">{xlsxFile.name}</strong></span>
                    <button 
                      type="button" 
                      onClick={(e) => {
                        e.preventDefault();
                        setXlsxFile(null);
                        setXlsxParsedItems([]);
                      }}
                      className="text-emerald-600 hover:text-emerald-900 font-bold ml-2 cursor-pointer"
                    >
                      Remover
                    </button>
                  </div>
                )}
              </div>

              {/* Table Preview of Parsed Items */}
              {xlsxParsedItems.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold text-slate-700 flex items-center gap-1">
                      📊 Pré-visualização dos dados lidos ({xlsxParsedItems.length} itens encontrados)
                    </h4>
                    <span className="text-[10px] text-slate-400 font-medium">
                      ⚠️ Duplicados no banco serão mesclados/atualizados automaticamente.
                    </span>
                  </div>

                  <div className="border border-slate-100 rounded-xl overflow-hidden shadow-xs">
                    <div className="overflow-x-auto max-h-60">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="bg-slate-50 text-[10px] font-bold text-slate-500 uppercase tracking-wider border-b border-slate-100 sticky top-0 z-10">
                            <th className="px-3 py-2">Item / Nome</th>
                            <th className="px-3 py-2">Categoria</th>
                            <th className="px-3 py-2 text-right">Preço</th>
                            <th className="px-3 py-2">Código</th>
                            <th className="px-3 py-2">Marca</th>
                            <th className="px-3 py-2 text-center">Estoque</th>
                            <th className="px-3 py-2 text-center">Ação / Status</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-50 text-xs">
                          {xlsxParsedItems.map((item, idx) => (
                            <tr key={idx} className={`hover:bg-slate-50/50 ${item.error ? 'bg-rose-50/25' : ''}`}>
                              <td className="px-3 py-2 min-w-40">
                                <div className="font-semibold text-slate-800">{item.name}</div>
                                {item.description && (
                                  <div className="text-[10px] text-slate-400 truncate max-w-60">{item.description}</div>
                                )}
                                {item.error && (
                                  <div className="text-[9px] text-rose-500 font-bold mt-0.5">{item.error}</div>
                                )}
                              </td>
                              <td className="px-3 py-2">
                                <span className="px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700">
                                  {categoryLabels[item.category] || item.category}
                                </span>
                                {item.category !== 'labor' && (
                                  <span className={`mt-1 block w-fit px-1.5 py-0.5 rounded text-[9px] font-extrabold border uppercase tracking-wider ${
                                    item.condition === 'reconditioned' ? 'bg-amber-50 text-amber-700 border border-amber-200' :
                                    item.condition === 'used' ? 'bg-purple-50 text-purple-700 border border-purple-200' :
                                    'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  }`}>
                                    {item.condition === 'reconditioned' ? 'Recondic.' : item.condition === 'used' ? 'Usada' : 'Nova'}
                                  </span>
                                )}
                              </td>
                              <td className="px-3 py-2 text-right font-bold text-slate-700 font-mono">
                                {formatCurrency(item.marketPrice)}
                              </td>
                              <td className="px-3 py-2 text-slate-500 font-mono text-[10px]">
                                {item.code || '-'}
                              </td>
                              <td className="px-3 py-2 text-slate-500">
                                {item.brand || '-'}
                              </td>
                              <td className="px-3 py-2 text-center text-slate-600 font-medium">
                                {item.stock ?? 5}
                              </td>
                              <td className="px-3 py-2 text-center">
                                {item.error ? (
                                  <span className="px-1.5 py-0.5 bg-rose-50 text-rose-600 rounded-[4px] text-[9px] font-bold">
                                    Inválido
                                  </span>
                                ) : item.status === 'update' ? (
                                  <span className="px-1.5 py-0.5 bg-amber-50 text-amber-600 rounded-[4px] text-[9px] font-bold" title="Já cadastrado. Atualizará preço e estoque">
                                    Atualizar Peça
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.5 bg-emerald-50 text-emerald-600 rounded-[4px] text-[9px] font-bold">
                                    Nova Peça
                                  </span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Footer */}
            <div className="flex justify-end items-center gap-3 p-5 border-t border-gray-100 bg-slate-50 shrink-0 rounded-b-2xl">
              <button
                type="button"
                onClick={() => {
                  setIsXlsxModalOpen(false);
                  setXlsxFile(null);
                  setXlsxParsedItems([]);
                }}
                className="px-4 py-2 bg-white hover:bg-gray-100 border border-gray-200 rounded-xl text-gray-700 text-xs font-bold transition-all cursor-pointer active:scale-95"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleXlsxImportSubmit}
                disabled={xlsxParsedItems.length === 0 || isXlsxImporting}
                className="flex items-center justify-center space-x-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 active:scale-95 disabled:opacity-50 text-white text-xs font-bold rounded-xl shadow-md transition-all cursor-pointer"
              >
                {isXlsxImporting ? (
                  <>
                    <svg className="animate-spin h-4 w-4 text-white" fill="none" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Processando Importação...</span>
                  </>
                ) : (
                  <>
                    <Check className="w-4 h-4" />
                    <span>Concluir Importação de {xlsxParsedItems.filter(i => !i.error).length} Itens</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
