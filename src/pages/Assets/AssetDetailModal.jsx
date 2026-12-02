import { useEffect, useState } from 'react';
import { ArrowLeftRight, Wrench } from 'lucide-react';
import { listMovementsByAsset } from '../../services/movementService.js';
import { listMaintenancesByAsset } from '../../services/maintenanceService.js';
import {
  ASSET_STATUS,
  CONSERVATION,
  MAINTENANCE_STATUS,
  MAINTENANCE_TYPES,
  labelOf,
} from '../../utils/constants.js';
import { formatCurrency, formatDate, formatDateTime } from '../../utils/formatters.js';
import Modal from '../../components/common/Modal.jsx';
import Badge from '../../components/common/Badge.jsx';

export default function AssetDetailModal({
  open,
  onClose,
  asset,
  categoryMap,
  locationMap,
  sectorMap,
}) {
  const [movements, setMovements] = useState([]);
  const [maintenances, setMaintenances] = useState([]);
  const [loadingHist, setLoadingHist] = useState(false);

  useEffect(() => {
    if (!open || !asset?.id) return;
    let active = true;
    setLoadingHist(true);
    Promise.all([
      listMovementsByAsset(asset.id).catch(() => []),
      listMaintenancesByAsset(asset.id).catch(() => []),
    ])
      .then(([movs, maints]) => {
        if (active) {
          setMovements(movs);
          setMaintenances(maints);
        }
      })
      .finally(() => {
        if (active) setLoadingHist(false);
      });
    return () => {
      active = false;
    };
  }, [open, asset?.id]);

  if (!asset) return null;

  const loc = locationMap[asset.locationId];
  const sectorName = loc ? sectorMap[loc.sectorId]?.name || loc.sector || '—' : '—';

  const details = [
    ['Código patrimonial', asset.code],
    ['Categoria', categoryMap[asset.categoryId]?.name || '—'],
    ['Setor', sectorName],
    ['Localização atual', loc?.name || 'Sem localização'],
    ['Responsável', asset.responsible || '—'],
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={asset.name}
      subtitle={`Código: ${asset.code}`}
      size="lg"
      footer={
        <button type="button" onClick={onClose} className="btn btn-secondary">
          Fechar
        </button>
      }
    >
      <div className="space-y-6">
        <div className="flex flex-wrap gap-2">
          <Badge list={ASSET_STATUS} value={asset.status} />
          <Badge list={CONSERVATION} value={asset.conservationStatus} />
        </div>

        {asset.description && (
          <p className="rounded-xl bg-slate-50 p-3.5 text-sm text-slate-600">
            {asset.description}
          </p>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {details.map(([label, value]) => (
            <div key={label} className="rounded-xl border border-slate-100 p-3">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                {label}
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">{value}</p>
            </div>
          ))}
        </div>

        {asset.observations && (
          <div>
            <h3 className="mb-1 text-xs font-bold uppercase tracking-wide text-slate-500">
              Observações
            </h3>
            <p className="text-sm text-slate-600">{asset.observations}</p>
          </div>
        )}

        {/* Histórico de Movimentações */}
        <div>
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-800">
            <ArrowLeftRight className="h-4 w-4 text-primary-600" />
            Histórico de Movimentações ({movements.length})
          </h3>
          {loadingHist ? (
            <p className="text-xs text-slate-400">Carregando histórico...</p>
          ) : movements.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhuma movimentação registrada.</p>
          ) : (
            <div className="space-y-2">
              {movements.map((m) => (
                <div
                  key={m.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-800">
                      {m.originLocationId
                        ? locationMap[m.originLocationId]?.name || 'Sala anterior'
                        : 'Sem localização'}{' '}
                      → {locationMap[m.destinationLocationId]?.name || 'Nova sala'}
                    </span>
                    <span className="text-slate-400">{formatDateTime(m.date)}</span>
                  </div>
                  <p className="mt-1 text-slate-600">Motivo: {m.reason}</p>
                  {m.observations && <p className="mt-0.5 text-slate-400">{m.observations}</p>}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Histórico de Manutenções */}
        <div>
          <h3 className="mb-2.5 flex items-center gap-2 text-sm font-bold text-slate-800">
            <Wrench className="h-4 w-4 text-amber-600" />
            Histórico de Manutenções ({maintenances.length})
          </h3>
          {loadingHist ? (
            <p className="text-xs text-slate-400">Carregando histórico...</p>
          ) : maintenances.length === 0 ? (
            <p className="text-xs text-slate-400">Nenhuma manutenção registrada.</p>
          ) : (
            <div className="space-y-2">
              {maintenances.map((mt) => (
                <div
                  key={mt.id}
                  className="rounded-xl border border-slate-100 bg-slate-50/70 p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge list={MAINTENANCE_STATUS} value={mt.status} />
                      <span className="font-semibold text-slate-700">
                        {labelOf(MAINTENANCE_TYPES, mt.type)}
                      </span>
                    </div>
                    <span className="text-slate-400">
                      Abertura: {formatDate(mt.openingDate)}
                      {mt.cost ? ` • ${formatCurrency(mt.cost)}` : ''}
                    </span>
                  </div>
                  <p className="mt-1 text-slate-600">{mt.problem}</p>
                  {mt.serviceDescription && (
                    <p className="mt-0.5 text-slate-500">Serviço: {mt.serviceDescription}</p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
