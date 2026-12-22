import { tableColumns } from './dashboardConfig.js';

function formatValue(value) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return value ? 'Activo' : 'Inactivo';
    return String(value);
}

export default function DataTable({ section, data, onEdit, onDelete, onPageChange, onPageSizeChange }) {
    const columns = tableColumns[section] ?? [];
    const paginated = section === 'medicines';
    const rows = paginated ? data?.items : data;
    if (!Array.isArray(rows) || rows.length === 0) return <div className="dashboard-empty">Todavía no hay registros en esta sección.</div>;

    return <>
        <div className="dashboard-table-wrap">
            <table className="dashboard-table">
                <thead><tr>{columns.map(([, label]) => <th key={label}>{label}</th>)}{onEdit && onDelete && <th>Acciones</th>}</tr></thead>
                <tbody>{rows.map((row) => <tr key={row.id}>
                    {columns.map(([key]) => <td key={key}>{formatValue(row[key])}</td>)}
                    {onEdit && onDelete && <td className="medicine-actions">
                        <button type="button" onClick={() => onEdit(row)}>Editar</button>
                        <button type="button" className="delete-action" onClick={() => onDelete(row)}>Eliminar</button>
                    </td>}
                </tr>)}</tbody>
            </table>
        </div>
        {paginated && <div className="medicine-pagination">
            <span>{data.totalCount} resultados · Página {data.page} de {data.totalPages}</span>
            <div className="medicine-pagination-controls">
                <label>Por página<select value={data.pageSize} onChange={(event) => onPageSizeChange(Number(event.target.value))}>
                    <option value="10">10</option><option value="25">25</option><option value="50">50</option>
                </select></label>
                <button type="button" onClick={() => onPageChange(data.page - 1)} disabled={data.page <= 1}>Anterior</button>
                <button type="button" onClick={() => onPageChange(data.page + 1)} disabled={data.page >= data.totalPages}>Siguiente</button>
            </div>
        </div>}
    </>;
}
