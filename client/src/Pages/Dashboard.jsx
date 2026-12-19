import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { companyAPI, driverAPI, loadAPI, paymentAPI, dashboardAPI, backupAPI } from '../services/api';
import { showError, showSuccess } from '../utils/toast';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from 'recharts';

export default function Dashboard() {
  const navigate = useNavigate();
  const [stats, setStats] = useState({
    companies: 0,
    drivers: 0,
    loads: 0,
    payments: 0,
  });
  const [monthlyData, setMonthlyData] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [availableYears, setAvailableYears] = useState([new Date().getFullYear()]);
  const [isBackingUp, setIsBackingUp] = useState(false);

  const handleDownloadBackup = async () => {
    try {
      setIsBackingUp(true);
      const response = await backupAPI.download();
      const disposition = response.headers['content-disposition'] || '';
      const fileName = disposition.match(/filename="?([^"]+)"?/)?.[1]
        || `db-backup-${new Date().toISOString().split('T')[0]}.zip`;
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showSuccess('Database backup downloaded');
    } catch (error) {
      let message = 'Failed to download backup';
      // Error bodies come back as a Blob because of responseType: 'blob'
      if (error.response?.data instanceof Blob) {
        try { message = JSON.parse(await error.response.data.text()).message || message; } catch { /* keep default */ }
      }
      showError(message);
    } finally {
      setIsBackingUp(false);
    }
  };

  useEffect(() => {
    fetchStats();
    fetchMonthlyAnalytics();
  }, [selectedYear]);

  const fetchStats = async () => {
    try {
      setIsLoading(true);
      const [companies, drivers, loads, payments] = await Promise.all([
        companyAPI.getAll(),
        driverAPI.getAll(),
        loadAPI.getAll(),
        paymentAPI.getAll(),
      ]);

      setStats({
        companies: companies.data.length,
        drivers: drivers.data.length,
        loads: loads.data.length,
        payments: payments.data.length,
      });

      // Extract unique years from payment transaction dates
      const years = [...new Set(
        payments.data
          .map(p => p.transaction_date || p.date)
          .filter(Boolean)
          .map(d => new Date(d).getFullYear())
      )].sort((a, b) => b - a);
      if (years.length > 0) {
        setAvailableYears(years);
        setSelectedYear(prev => years.includes(prev) ? prev : years[0]);
      }
    } catch (error) {
      console.error('Failed to fetch stats');
    } finally {
      setIsLoading(false);
    }
  };

  const fetchMonthlyAnalytics = async () => {
    try {
      const response = await dashboardAPI.getMonthlyRentalAnalytics(selectedYear);
      setMonthlyData(response.data.data);
    } catch (error) {
      console.error('Failed to fetch monthly analytics');
    }
  };

  const StatCard = ({ title, value, icon, color, onClick }) => (
    <div
      className={`bg-white rounded-lg shadow-md p-4 md:p-6 border-l-4 ${color} ${onClick ? 'cursor-pointer hover:shadow-lg transition-shadow' : ''}`}
      onClick={onClick}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-xs md:text-sm font-medium">{title}</p>
          <p className="text-2xl md:text-3xl font-bold text-gray-800 mt-2">{isLoading ? '-' : value}</p>
        </div>
        <div className={`text-3xl md:text-4xl ${color.replace('border', 'text')}`}>
          {icon}
        </div>
      </div>
    </div>
  );

  return (
    <div className="p-4 md:p-6 bg-gray-50 min-h-screen">
      <div className="mb-6 md:mb-8 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-4xl font-bold text-gray-800">Dashboard</h1>
          <p className="text-sm md:text-base text-gray-600 mt-2">Welcome to EESA Road Freight Transport</p>
        </div>
        <button
          type="button"
          onClick={handleDownloadBackup}
          disabled={isBackingUp}
          className="self-start px-4 py-2 rounded-lg bg-gray-800 text-white text-sm font-semibold hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isBackingUp ? 'Preparing backup...' : 'Download DB Backup'}
        </button>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
        <StatCard
          title="Companies"
          value={stats.companies}
          icon="🏢"
          color="border-blue-500"
          onClick={() => navigate('/companies')}
        />
        <StatCard
          title="Drivers"
          value={stats.drivers}
          icon="👤"
          color="border-yellow-500"
          onClick={() => navigate('/drivers')}
        />
        <StatCard
          title="Rental Requests"
          value={stats.loads}
          icon="📦"
          color="border-purple-500"
          onClick={() => navigate('/loads')}
        />
        <StatCard
          title="Payments"
          value={stats.payments}
          icon="💰"
          color="border-red-500"
          onClick={() => navigate('/payments')}
        />
      </div>

      {/* Monthly Rental Analytics Chart */}
      <div className="bg-white rounded-lg shadow-md p-4 md:p-8 mb-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h2 className="text-xl md:text-2xl font-bold text-gray-800">Monthly Rental Analytics</h2>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(parseInt(e.target.value))}
            className="px-3 md:px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm md:text-base"
          >
            {availableYears.map(year => (
              <option key={year} value={year}>{year}</option>
            ))}
          </select>
        </div>
        <div className="h-64 md:h-96">
          <ResponsiveContainer width="100%" height="100%">
          <BarChart data={monthlyData} margin={{ top: 20, right: 30, left: 20, bottom: 5 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="month" />
            <YAxis />
            <Tooltip
              formatter={(value) => `${value.toLocaleString()} SR`}
              contentStyle={{ backgroundColor: '#fff', border: '1px solid #ccc' }}
            />
            <Legend />
            <Bar dataKey="revenue" fill="#3b82f6" name="Revenue (Company Payments)" />
            <Bar dataKey="cost" fill="#ef4444" name="Cost (Driver Payments)" />
            <Bar dataKey="profit" fill="#10b981" name="Profit" />
          </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

     
    </div>
  );
}
