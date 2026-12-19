import { useState, useEffect } from 'react';
import * as XLSX from 'xlsx';
import { transactionAPI, companyAPI, driverAPI, paymentAPI, vehicleTypeAPI, agentAPI } from '../services/api';
import Pagination from '../components/Pagination';

import Button from '../components/Button';
import Form from '../components/Form';
import Modal from '../components/Modal';
import { showSuccess, showError, showConfirm } from '../utils/toast';
import { formatDate } from '../utils/dateUtils';

// 📊 Summary Card Component
const StatCard = ({ title, value, icon, color = 'blue' }) => {
  const colorClasses = {
    blue: 'bg-blue-500',
    green: 'bg-green-500',
    red: 'bg-red-500',
    yellow: 'bg-yellow-500',
    purple: 'bg-purple-500',
  };

  return (
    <div className="bg-white rounded-lg shadow-md p-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-gray-600 text-sm font-medium mb-1">{title}</p>
          <p className="text-2xl font-bold text-gray-800">{value}</p>
        </div>
        <div className={`${colorClasses[color]} p-3 rounded-lg`}>
          <span className="text-white text-2xl">{icon}</span>
        </div>
      </div>
    </div>
  );
};

export default function RentalTransaction() {
  const [isLoading, setIsLoading] = useState(false);
  const [companies, setCompanies] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [vehicleTypes, setVehicleTypes] = useState([]);
  const [agents, setAgents] = useState([]);
  const [companyType, setCompanyType] = useState('existing'); // 'existing' or 'new'
  const [driverType, setDriverType] = useState('existing'); // 'existing' or 'new'
  const [agentType, setAgentType] = useState('existing'); // 'existing' or 'new'
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);
  const [viewData, setViewData] = useState(null);
  const [errors, setErrors] = useState({});
  const [transactions, setTransactions] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  // Bulk upload state
  const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
  const [bulkRows, setBulkRows] = useState([]);
  const [bulkResults, setBulkResults] = useState(null);
  const [isBulkLoading, setIsBulkLoading] = useState(false);

  const [formValues, setFormValues] = useState({
    // Company
    company_id: '',
    company_name: '',
    company_contact: '',
    company_address: '',
    company_email: '',
    company_phone_country_code: '+91',
    company_phone_number: '',

    // Driver
    driver_id: '',
    driver_name: '',
    driver_iqama_id: '',
    driver_phone_country_code: '+966',
    driver_phone_number: '',

    // Vehicle & Acquisition
    vehicle_type: '',
    plate_no: '',
    acquisition_cost: '',
    acquisition_date: '',

    // Load & Rental
    from_location: '',
    to_location: '',
    rental_amount: '',
    rental_date: '',

    // Agent
    agent_id: '',
    agent_name: '',
    agent_phone_country_code: '+966',
    agent_phone_number: '',
    agent_email: '',
    agent_location: '',
  });

  const resetForm = () => {
    setFormValues({
      company_id: '', company_name: '', company_contact: '', company_address: '',
      company_email: '', company_phone_country_code: '+91', company_phone_number: '',
      driver_id: '', driver_name: '', driver_iqama_id: '',
      driver_phone_country_code: '+966', driver_phone_number: '',
      vehicle_type: '', plate_no: '', acquisition_cost: '', acquisition_date: '',
      from_location: '', to_location: '', rental_amount: '', rental_date: '',
      agent_id: '', agent_name: '', agent_phone_country_code: '+966',
      agent_phone_number: '', agent_email: '', agent_location: '',
    });
    setCompanyType('existing');
    setDriverType('existing');
    setAgentType('existing');
    setEditingId(null);
    setErrors({});
  };

  useEffect(() => {
    fetchCompanies();
    fetchDrivers();
    fetchVehicleTypes();
    fetchAgents();
    fetchTransactions();
  }, []);

  const fetchTransactions = async () => {
    try {
      // Fetch all payments and filter for rental payments (driver-rental type)
      const response = await paymentAPI.getAll();
      const rentalPayments = response.data.filter(p => p.payment_type === 'driver-rental');

      // Enhance with acquisition payment data
      const enhancedPayments = rentalPayments.map(rental => {
        // Handle both cases: related_payment_id can be a string ID or a populated object
        let relatedPaymentId = rental.related_payment_id;
        if (typeof relatedPaymentId === 'object' && relatedPaymentId?._id) {
          // If it's a populated object, get the _id
          relatedPaymentId = relatedPaymentId._id;
        }
        relatedPaymentId = relatedPaymentId?.toString?.() || relatedPaymentId;

        const acquisitionPayment = response.data.find(p => {
          let paymentId = p._id?.toString?.() || p._id;
          return paymentId === relatedPaymentId && p.payment_type === 'vehicle-acquisition';
        });

        // If not found by ID, try to find by payment object (in case it's populated)
        if (!acquisitionPayment && typeof rental.related_payment_id === 'object') {
          const relatedPaymentFromObject = rental.related_payment_id;
          if (relatedPaymentFromObject?.payment_type === 'vehicle-acquisition') {
            return {
              ...rental,
              acquisition_amount: relatedPaymentFromObject.total_amount,
              acquisition_date: relatedPaymentFromObject.transaction_date,
              acquisition_payment: relatedPaymentFromObject,
            };
          }
        }

        return {
          ...rental,
          acquisition_amount: acquisitionPayment?.total_amount,
          acquisition_date: acquisitionPayment?.transaction_date,
          acquisition_payment: acquisitionPayment || null,
        };
      });

      setTransactions(enhancedPayments);
    } catch (error) {
      showError('Failed to fetch transactions');
      console.error('Fetch error:', error);
    }
  };

  const fetchCompanies = async () => {
    try {
      const response = await companyAPI.getAll();
      setCompanies(response.data);
    } catch (error) {
      showError('Failed to fetch companies');
    }
  };

  const fetchDrivers = async () => {
    try {
      const response = await driverAPI.getAll();
      setDrivers(response.data);
    } catch (error) {
      showError('Failed to fetch drivers');
    }
  };

  const fetchVehicleTypes = async () => {
    try {
      const response = await vehicleTypeAPI.getAll();
      setVehicleTypes(response.data);
    } catch (error) {
      showError('Failed to fetch vehicle types');
    }
  };

  const fetchAgents = async () => {
    try {
      const response = await agentAPI.getAll();
      setAgents(response.data);
    } catch {
      // agents are optional — silent fail
    }
  };

  const BULK_COLUMNS = [
    'company_name', 'company_contact', 'company_address', 'driver_name', 'driver_iqama_id', 'driver_phone_number',
    'agent_name',
    'vehicle_type', 'plate_no', 'acquisition_cost', 'acquisition_date',
    'from_location', 'to_location', 'rental_amount', 'rental_date',
  ];

  const downloadTemplate = () => {
    const ws = XLSX.utils.aoa_to_sheet([
      BULK_COLUMNS,
      ['Saudi Co.', 'Mohammed Ahmed', 'Riyadh, Saudi Arabia', 'Ahmed Ali', '2345678901', '0501234567', 'Ahmad (optional)', 'Truck', 'ABC-1234', '15000', '2026-02-01', 'Riyadh', 'Jeddah', '8000', '2026-02-01'],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
    XLSX.writeFile(wb, 'rental_transactions_template.xlsx');
  };

  // ── Export (same columns as the upload template, so the file can be re-uploaded) ──
  const toDateStr = (d) => {
    if (!d) return '';
    const dt = new Date(d);
    return isNaN(dt) ? '' : dt.toISOString().split('T')[0];
  };

  // t has the getById shape: { company, driver, agent, vehicle_type, from_location, to_location, rental_date, payments: { acquisition, rental } }
  const toTemplateRow = (t) => {
    const acq = t.payments?.acquisition || {};
    const rent = t.payments?.rental || {};
    return {
      company_name: t.company?.name || '',
      company_contact: t.company?.contact || '',
      company_address: t.company?.address || '',
      driver_name: t.driver?.name || '',
      driver_iqama_id: t.driver?.iqama_id || '',
      driver_phone_number: t.driver?.phone_number || '',
      agent_name: t.agent?.name || '',
      vehicle_type: t.vehicle_type || acq.vehicle_type || rent.vehicle_type || '',
      plate_no: acq.plate_no || rent.plate_no || '',
      acquisition_cost: acq.total_amount ?? '',
      acquisition_date: toDateStr(acq.acquisition_date || acq.transaction_date),
      from_location: t.from_location || rent.from_location || '',
      to_location: t.to_location || rent.to_location || '',
      rental_amount: rent.total_amount ?? t.rental_amount ?? '',
      rental_date: toDateStr(rent.rental_date || t.rental_date || rent.transaction_date),
    };
  };

  // List rows are rental payments — rebuild the getById shape from them and the loaded masters
  const listItemToDetail = (tx) => {
    const idOf = (v) => (v && typeof v === 'object' ? v._id : v)?.toString?.();
    const companyId = idOf(tx.company_id) || idOf(tx.load_id?.company_id);
    const driverId = idOf(tx.driver_id) || idOf(tx.load_id?.driver_id);
    const company = companies.find(c => c._id === companyId)
      || (typeof tx.company_id === 'object' ? tx.company_id : null)
      || { name: tx.payee || '' };
    const driver = drivers.find(d => d._id === driverId) || { name: tx.payer || '' };
    return {
      company,
      driver,
      agent: tx.load_id?.agent_id || null,
      vehicle_type: tx.vehicle_type,
      from_location: tx.from_location,
      to_location: tx.to_location,
      rental_date: tx.rental_date,
      payments: { rental: tx, acquisition: tx.acquisition_payment },
    };
  };

  const writeTemplateFile = (rows, fileName) => {
    const numbered = rows.map((r, i) => ({ 'S.No': i + 1, ...r }));
    const ws = XLSX.utils.json_to_sheet(numbered, { header: ['S.No', ...BULK_COLUMNS] });
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Transactions');
    XLSX.writeFile(wb, fileName);
  };

  const handleExportAll = () => {
    const list = getFilteredTransactions();
    if (list.length === 0) {
      showError('No transactions to export');
      return;
    }
    writeTemplateFile(
      list.map(tx => toTemplateRow(listItemToDetail(tx))),
      `rental_transactions_${new Date().toISOString().split('T')[0]}.xlsx`
    );
  };

  const handleExportOne = (t) => {
    if (!t) return;
    writeTemplateFile([toTemplateRow(t)], `rental_transaction_${t.rental_code || 'export'}.xlsx`);
  };

  const handleExcelParse = (e) => {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      const wb = XLSX.read(evt.target.result, { type: 'binary', cellDates: true });
      const ws = wb.Sheets[wb.SheetNames[0]];
      const data = XLSX.utils.sheet_to_json(ws, { defval: '' });

      // Normalize date fields that Excel may return as Date objects
      const normalized = data.map(row => {
        const normalize = (val) => {
          if (val instanceof Date) return val.toISOString().split('T')[0];
          return String(val).trim();
        };
        return {
          ...row,
          acquisition_date: normalize(row.acquisition_date),
          rental_date: normalize(row.rental_date),
          acquisition_cost: String(row.acquisition_cost),
          rental_amount: String(row.rental_amount),
        };
      });

      setBulkRows(normalized);
      setBulkResults(null);
    };
    reader.readAsBinaryString(file);
  };

  const handleBulkUpload = async () => {
    if (bulkRows.length === 0) return;
    try {
      setIsBulkLoading(true);
      const response = await transactionAPI.bulkCreate(bulkRows);
      setBulkResults(response.data.results);
      fetchTransactions();
    } catch (error) {
      showError(error.response?.data?.message || 'Bulk upload failed');
    } finally {
      setIsBulkLoading(false);
    }
  };

  const handleFormChange = (values) => {
    // Auto-fill vehicle fields when an existing driver is selected
    if (driverType === 'existing' && values.driver_id && values.driver_id !== formValues.driver_id) {
      const selectedDriver = drivers.find(d => d._id === values.driver_id);
      if (selectedDriver) {
        setFormValues({
          ...values,
          vehicle_type: selectedDriver.vehicle_type || values.vehicle_type,
          plate_no: selectedDriver.plate_no || values.plate_no,
        });
        if (Object.keys(errors).length > 0) setErrors({});
        return;
      }
    }
    setFormValues(values);
    // Clear errors when user starts typing
    if (Object.keys(errors).length > 0) {
      setErrors({});
    }
  };

  const validateForm = () => {
    const newErrors = {};

    // Company validation
    if (companyType === 'existing' && !formValues.company_id) {
      newErrors.company_id = 'Please select a company';
    } else if (companyType === 'new') {
      if (!formValues.company_name) newErrors.company_name = 'Company name is required';
      if (!formValues.company_contact) newErrors.company_contact = 'Contact person is required';
      if (!formValues.company_address) newErrors.company_address = 'Company address is required';
    }

    // Driver validation
    if (driverType === 'existing' && !formValues.driver_id) {
      newErrors.driver_id = 'Please select a driver';
    } else if (driverType === 'new') {
      if (!formValues.driver_name) newErrors.driver_name = 'Driver name is required';
      if (!formValues.driver_iqama_id) newErrors.driver_iqama_id = 'Iqama ID is required';
      if (!formValues.driver_phone_number) newErrors.driver_phone_number = 'Phone number is required';
    }

    // Vehicle & Acquisition validation
    if (!formValues.vehicle_type) newErrors.vehicle_type = 'Vehicle type is required';
    if (formValues.acquisition_cost === '' || formValues.acquisition_cost === null || formValues.acquisition_cost === undefined) newErrors.acquisition_cost = 'Acquisition cost is required';
    if (formValues.acquisition_cost !== '' && isNaN(formValues.acquisition_cost)) {
      newErrors.acquisition_cost = 'Acquisition cost must be a number';
    }
    if (!formValues.acquisition_date) newErrors.acquisition_date = 'Acquisition date is required';

    // Load & Rental validation
    if (!formValues.from_location) newErrors.from_location = 'From location is required';
    if (!formValues.to_location) newErrors.to_location = 'To location is required';
    if (formValues.rental_amount === '' || formValues.rental_amount === null || formValues.rental_amount === undefined) newErrors.rental_amount = 'Rental amount is required';
    if (formValues.rental_amount !== '' && isNaN(formValues.rental_amount)) {
      newErrors.rental_amount = 'Rental amount must be a number';
    }
    if (!formValues.rental_date) newErrors.rental_date = 'Rental date is required';

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      showError('Please fix all errors before submitting');
      return;
    }

    try {
      setIsLoading(true);

      // Prepare payload based on company and driver types
      const payload = {
        // Company data
        ...(companyType === 'existing' && { company_id: formValues.company_id }),
        ...(companyType === 'new' && {
          company_name: formValues.company_name,
          company_contact: formValues.company_contact,
          company_address: formValues.company_address,
          company_email: formValues.company_email,
          company_phone_country_code: formValues.company_phone_country_code,
          company_phone_number: formValues.company_phone_number,
        }),

        // Driver data
        ...(driverType === 'existing' && { driver_id: formValues.driver_id }),
        ...(driverType === 'new' && {
          driver_name: formValues.driver_name,
          driver_iqama_id: formValues.driver_iqama_id,
          driver_phone_country_code: formValues.driver_phone_country_code,
          driver_phone_number: formValues.driver_phone_number,
        }),

        // Vehicle & Acquisition
        vehicle_type: formValues.vehicle_type,
        plate_no: formValues.plate_no || undefined,
        acquisition_cost: parseFloat(formValues.acquisition_cost),
        acquisition_date: formValues.acquisition_date,

        // Load & Rental
        from_location: formValues.from_location,
        to_location: formValues.to_location,
        rental_amount: parseFloat(formValues.rental_amount),
        rental_date: formValues.rental_date,

      };

      // Agent (optional) — create new agent first if needed
      if (agentType === 'existing') {
        payload.agent_id = formValues.agent_id || null;
      } else if (agentType === 'new' && formValues.agent_name) {
        const newAgent = await agentAPI.create({
          name: formValues.agent_name,
          phone_country_code: formValues.agent_phone_country_code,
          phone_number: formValues.agent_phone_number,
          email: formValues.agent_email,
          location: formValues.agent_location,
        });
        payload.agent_id = newAgent.data._id;
      }

      let response;
      if (editingId) {
        // Update existing transaction
        response = await transactionAPI.update(editingId, payload);
        showSuccess('Rental transaction updated successfully!');
      } else {
        // Create new transaction
        response = await transactionAPI.createRentalTransaction(payload);
        showSuccess('Rental transaction created successfully!');
      }

      // Refresh transactions list
      fetchTransactions();

      resetForm();
      setIsModalOpen(false);

      console.log('Transaction created:', response.data);
    } catch (error) {
      console.error('Error:', error);
      showError(error.response?.data?.message || 'Failed to create rental transaction');
    } finally {
      setIsLoading(false);
    }
  };
  console.log(companies);

  const companyOptions = companies?.map(c => ({
    value: c._id,
    label: c.name
  }));

  const driverOptions = drivers.map(d => ({
    value: d._id,
    label: d.name
  }));

  const vehicleTypeOptions = vehicleTypes.map(vt => ({
    value: vt.name,
    label: vt.name,
  }));

  const agentOptions = [
    { value: '', label: '— No Agent —' },
    ...agents.map(a => ({ value: a._id, label: a.name })),
  ];


  const countryCodeOptions = [
    { value: '+91', label: '+91 (India)' },
    { value: '+966', label: '+966 (Saudi Arabia)' },
    { value: '+971', label: '+971 (UAE)' },
  ];
  // View transaction
  const handleView = async (transaction) => {
    try {
      const id = transaction.load_id?._id || transaction.load_id;
      const response = await transactionAPI.getById(id);
      setViewData(response.data);
      setIsViewModalOpen(true);
    } catch (error) {
      console.error('View error:', error);
      showError('Failed to fetch transaction details');
    }
  };

  // Delete transaction
  const handleDelete = (transaction) => {
    const id = transaction.load_id?._id || transaction.load_id;
    showConfirm('Delete this rental transaction? This will also delete all linked payments and cannot be undone.', async () => {
      try {
        setIsLoading(true);
        await transactionAPI.delete(id);
        showSuccess('Rental transaction deleted successfully');
        fetchTransactions();
      } catch (error) {
        showError(error.response?.data?.message || 'Failed to delete rental transaction');
      } finally {
        setIsLoading(false);
      }
    });
  };

  // Edit transaction
  const handleEdit = async (transaction) => {
    try {
      const id = transaction.load_id?._id || transaction.load_id;
      const response = await transactionAPI.getById(id);

      const t = response.data;

      setFormValues({
        company_id: t.company?._id || '',
        driver_id: t.driver?._id || '',
        vehicle_type: t.vehicle_type || '',
        plate_no: t.payments?.acquisition?.plate_no || '',
        acquisition_cost: t.payments?.acquisition?.total_amount || '',
        acquisition_date: t.payments?.acquisition?.acquisition_date?.split('T')[0] || '',
        from_location: t.from_location || '',
        to_location: t.to_location || '',
        rental_amount: t.payments?.rental?.total_amount || '',
        rental_date: t.payments?.rental?.rental_date?.split('T')[0] || '',
        agent_id: t.agent?._id || '',
        agent_name: '',
        agent_phone_country_code: '+966',
        agent_phone_number: '',
        agent_email: '',
        agent_location: '',
      });

      setEditingId(id);
      setCompanyType('existing');
      setDriverType('existing');
      setAgentType('existing');
      setIsModalOpen(true);
    } catch (error) {
      console.error('Edit fetch error:', error);
      showError('Failed to load transaction for editing');
    }
  };

  // Filter transactions based on search query
  const getFilteredTransactions = () => {
    if (!searchQuery.trim()) {
      return transactions;
    }

    const query = searchQuery.toLowerCase();
    return transactions.filter((transaction) => {
      const rentalCode = transaction.load_id?.rental_code?.toLowerCase() || '';
      const companyName = (transaction.company_id?.name || transaction.payee || '').toLowerCase();
      const driverName = (transaction.payer || '').toLowerCase();
      const vehicleNumber = (transaction.plate_no || '').toLowerCase();
      const agentName = (transaction.load_id?.agent_id?.name || '').toLowerCase();

      return rentalCode.includes(query) || companyName.includes(query) || driverName.includes(query) || vehicleNumber.includes(query) || agentName.includes(query);
    });
  };

  // 📊 Calculate Summary Statistics
  const calculateSummary = () => {
    const filteredTransactions = getFilteredTransactions();
    if (!filteredTransactions || filteredTransactions.length === 0) {
      return { totalRevenue: 0, totalCost: 0, netProfit: 0, count: 0 };
    }

    const totalRevenue = filteredTransactions.reduce((sum, t) => sum + (t.acquisition_amount || 0), 0);
    const totalCost = filteredTransactions.reduce((sum, t) => sum + (t.total_amount || 0), 0);
    const netProfit = totalRevenue - totalCost;
    const count = filteredTransactions.length;

    return { totalRevenue, totalCost, netProfit, count };
  };

  return (
    <div className="p-4 md:p-6">
      <div className="mb-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <h1 className="text-2xl md:text-3xl font-bold text-gray-800">Rental Transactions</h1>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => { setIsBulkModalOpen(true); setBulkRows([]); setBulkResults(null); }}>
              Upload Excel
            </Button>
            <Button variant="secondary" onClick={handleExportAll} disabled={transactions.length === 0}>
              Export All
            </Button>
            <Button variant="success" onClick={() => { resetForm(); setIsModalOpen(true); }}>
              + New Rental Transaction
            </Button>
          </div>
        </div>

        {/* <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded-lg mb-6">
          <h2 className="font-semibold text-blue-900 mb-2">Complete Rental Setup in One Step</h2>
          <p className="text-blue-800 text-sm">
            This form creates a complete rental transaction including company, driver, vehicle acquisition,
            and rental payment in a single operation. You can select existing companies and drivers or create new ones on-the-fly.
          </p>
        </div> */}
      </div>

      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        title={editingId ? "Edit Rental Transaction" : "New Rental Transaction"}
        size="xl"
        footer={
          <div className="flex gap-3">
            <Button
              variant="secondary"
              onClick={() => {
                setIsModalOpen(false);
                setEditingId(null);
              }}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              onClick={handleSubmit}
              disabled={isLoading}
            >
              {isLoading ? 'Processing...' : (editingId ? 'Update Transaction' : 'Create Transaction')}
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* Company Section */}
          <div className="border-b pb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Company Information</h3>

            <div className="mb-4 flex gap-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="companyType"
                  value="existing"
                  checked={companyType === 'existing'}
                  onChange={(e) => {
                    setCompanyType(e.target.value);
                    setFormValues({ ...formValues, company_id: '', company_name: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Select Existing Company</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="companyType"
                  value="new"
                  checked={companyType === 'new'}
                  onChange={(e) => {
                    setCompanyType(e.target.value);
                    setFormValues({ ...formValues, company_id: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Create New Company</span>
              </label>
            </div>

            {companyType === 'existing' ? (
              <Form
                fields={[
                  {
                    name: 'company_id',
                    label: 'Company',
                    type: 'select',
                    options: companyOptions,
                    searchable: true,
                    required: true,
                  },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            ) : (
              <Form
                fields={[
                  { name: 'company_name', label: 'Company Name', placeholder: 'Enter company name', required: true },
                  { name: 'company_contact', label: 'Contact Person', placeholder: 'Enter contact person name', required: true },
                  { name: 'company_address', label: 'Address', placeholder: 'Enter company address', required: true },
                  { name: 'company_email', label: 'Email', type: 'email', placeholder: 'Enter email' },
                  {
                    name: 'company_phone_country_code',
                    label: 'Country Code',
                    type: 'select',
                    options: countryCodeOptions,
                    searchable: true,
                  },
                  { name: 'company_phone_number', label: 'Phone Number', placeholder: 'Enter phone number' },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            )}
          </div>

          {/* Driver Section */}
          <div className="border-b pb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Driver Information</h3>

            <div className="mb-4 flex gap-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="driverType"
                  value="existing"
                  checked={driverType === 'existing'}
                  onChange={(e) => {
                    setDriverType(e.target.value);
                    setFormValues({ ...formValues, driver_id: '', driver_name: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Select Existing Driver</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="driverType"
                  value="new"
                  checked={driverType === 'new'}
                  onChange={(e) => {
                    setDriverType(e.target.value);
                    setFormValues({ ...formValues, driver_id: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Create New Driver</span>
              </label>
            </div>

            {driverType === 'existing' ? (
              <Form
                fields={[
                  {
                    name: 'driver_id',
                    label: 'Driver',
                    type: 'select',
                    options: driverOptions,
                    searchable: true,
                    required: true,
                  },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            ) : (
              <Form
                fields={[
                  { name: 'driver_name', label: 'Driver Name', placeholder: 'Enter driver name', required: true },
                  { name: 'driver_iqama_id', label: 'Iqama ID', placeholder: 'Enter iqama/ID number', required: true },
                  {
                    name: 'driver_phone_country_code',
                    label: 'Country Code',
                    type: 'select',
                    options: countryCodeOptions,
                    searchable: true,
                  },
                  { name: 'driver_phone_number', label: 'Phone Number', placeholder: 'Enter phone number', required: true },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            )}
          </div>

          {/* Agent Section */}
          <div className="border-b pb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-1">Agent <span className="text-sm font-normal text-gray-400">(optional)</span></h3>
            <p className="text-xs text-gray-500 mb-4">Select the agent who sourced this rental, if applicable.</p>

            <div className="mb-4 flex gap-4">
              <label className="flex items-center">
                <input
                  type="radio"
                  name="agentType"
                  value="existing"
                  checked={agentType === 'existing'}
                  onChange={(e) => {
                    setAgentType(e.target.value);
                    setFormValues({ ...formValues, agent_id: '', agent_name: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Select Existing Agent</span>
              </label>
              <label className="flex items-center">
                <input
                  type="radio"
                  name="agentType"
                  value="new"
                  checked={agentType === 'new'}
                  onChange={(e) => {
                    setAgentType(e.target.value);
                    setFormValues({ ...formValues, agent_id: '' });
                  }}
                  className="mr-2"
                />
                <span className="text-gray-700">Create New Agent</span>
              </label>
            </div>

            {agentType === 'existing' ? (
              <Form
                fields={[
                  { name: 'agent_id', label: 'Agent', type: 'select', options: agentOptions, searchable: true },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            ) : (
              <Form
                fields={[
                  { name: 'agent_name', label: 'Agent Name', placeholder: 'Enter agent name', required: true },
                  {
                    name: 'agent_phone_country_code',
                    label: 'Country Code',
                    type: 'select',
                    options: countryCodeOptions,
                    searchable: true,
                  },
                  { name: 'agent_phone_number', label: 'Phone Number', placeholder: 'Enter phone number' },
                  { name: 'agent_email', label: 'Email', type: 'email', placeholder: 'Enter email (optional)' },
                  { name: 'agent_location', label: 'Location', placeholder: 'Enter location (optional)' },
                ]}
                values={formValues}
                errors={errors}
                onChange={handleFormChange}
                isLoading={isLoading}
              />
            )}
          </div>

          {/* Vehicle & Acquisition Section */}
          <div className="border-b pb-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Vehicle Rental Details</h3>
            <Form
              fields={[
                { name: 'vehicle_type', label: 'Vehicle Type', type: 'select', options: vehicleTypeOptions, searchable: true, required: true },
                { name: 'plate_no', label: 'Plate Number', placeholder: 'e.g., ABC-1234' },
                { name: 'acquisition_cost', label: 'Vehicle Cost', type: 'number', placeholder: '0', required: true },
                { name: 'acquisition_date', label: 'Purchase Date', type: 'date', required: true },
              ]}
              values={formValues}
              errors={errors}
              onChange={handleFormChange}
              isLoading={isLoading}
            />
          </div>

          {/* Load & Rental Section */}
          <div>
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Load & Rental Details</h3>
            <Form
              fields={[
                { name: 'from_location', label: 'From Location', placeholder: 'e.g., Riyadh', required: true },
                { name: 'to_location', label: 'To Location', placeholder: 'e.g., Jeddah', required: true },
                { name: 'rental_amount', label: 'Rental Amount', type: 'number', placeholder: '0', required: true },
                { name: 'rental_date', label: 'Rental Date', type: 'date', required: true },
              ]}
              values={formValues}
              errors={errors}
              onChange={handleFormChange}
              isLoading={isLoading}
            />
          </div>
        </div>
      </Modal>

      {/* Transactions Table */}
      <div className="mt-12">
        {/* <h2 className="text-2xl font-bold text-gray-800 mb-6">Rental Transactions</h2> */}

        {/* Search Bar */}
        {transactions.length > 0 && (
          <div className="mb-6">
            <input
              type="text"
              placeholder="Search by rental code, company name, driver name, or vehicle number..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        )}

        {/* Summary Cards */}
        {transactions.length > 0 && (() => {
          const summary = calculateSummary();
          return (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
              <StatCard
                title="Total Revenue"
                value={`SR ${summary.totalRevenue.toLocaleString()}`}
                icon="💵"
                color="green"
              />
              <StatCard
                title="Total Cost"
                value={`SR ${summary.totalCost.toLocaleString()}`}
                icon="💸"
                color="red"
              />
              <StatCard
                title="Net Profit/Loss"
                value={`SR ${summary.netProfit.toLocaleString()}`}
                icon={summary.netProfit >= 0 ? '📈' : '📉'}
                color={summary.netProfit >= 0 ? 'green' : 'red'}
              />
              <StatCard
                title="Total Transactions"
                value={summary.count}
                icon="🔄"
                color="purple"
              />
            </div>
          );
        })()}

        {transactions.length === 0 ? (
          <div className="bg-gray-50 p-8 rounded-lg text-center">
            <p className="text-gray-600">No rental transactions yet. Click "New Rental Transaction" to create one.</p>
          </div>
        ) : getFilteredTransactions().length === 0 ? (
          <div className="bg-gray-50 p-8 rounded-lg text-center">
            <p className="text-gray-600">No transactions match your search criteria.</p>
          </div>
        ) : (
          <>
          <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(getFilteredTransactions().length / pageSize)}
            totalItems={getFilteredTransactions().length}
            pageSize={pageSize}
            onPageChange={setCurrentPage}
            onPageSizeChange={(size) => { setPageSize(size); setCurrentPage(1); }}
          />
          <div className="overflow-x-auto bg-white rounded-lg shadow mt-3">
            <table className="w-full border-collapse min-w-max">
              <thead>
                <tr className="bg-gray-100 border-b">
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Date</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Rental Code</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Name</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Company</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Agent</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">From</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">To</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Vehicle Type</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Vehicle Cost</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Driver Cost</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Net Profit/Loss</th>
                  <th className="px-3 md:px-6 py-3 text-left text-xs md:text-sm font-semibold text-gray-800 whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody>
                {getFilteredTransactions().slice((currentPage - 1) * pageSize, currentPage * pageSize).map((transaction,i) => {
                  const revenue = transaction.acquisition_amount || 0;
                  const cost = transaction.total_amount || 0;
                  const netProfit = revenue - cost;
                  const isProfitable = netProfit >= 0;

                  return (
                    <tr key={transaction._id} className="border-b hover:bg-gray-50">
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700 whitespace-nowrap">{transaction.acquisition_date ? formatDate(transaction.acquisition_date) : 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700 whitespace-nowrap">{transaction.load_id?.rental_code || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.payer || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.company_id?.name || transaction.payee || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.load_id?.agent_id?.name || '-'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.from_location || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.to_location || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700">{transaction.vehicle_type || 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700 whitespace-nowrap">{revenue ? `${revenue.toLocaleString()} SR` : 'N/A'}</td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm text-gray-700 whitespace-nowrap">{cost ? `${cost.toLocaleString()} SR` : 'N/A'}</td>
                      <td className={`px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm font-semibold whitespace-nowrap ${isProfitable ? 'text-green-600' : 'text-red-600'}`}>
                        {revenue && cost ? `${netProfit.toLocaleString()} SR` : 'N/A'}
                      </td>
                      <td className="px-3 md:px-6 py-3 md:py-4 text-xs md:text-sm">
                        <div className="flex gap-1 md:gap-2">
                          <Button
                            variant="primary"
                            onClick={() => handleView(transaction)}
                            size="sm"
                          >
                            View
                          </Button>
                          <Button
                            variant="secondary"
                            onClick={() => handleEdit(transaction)}
                            size="sm"
                          >
                            Edit
                          </Button>
                          <Button
                            variant="danger"
                            onClick={() => handleDelete(transaction)}
                            size="sm"
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          </>
        )}
      </div>

      {/* Bulk Upload Modal */}
      <Modal
        isOpen={isBulkModalOpen}
        onClose={() => setIsBulkModalOpen(false)}
        title="Bulk Upload Rental Transactions"
        size="xl"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" onClick={() => setIsBulkModalOpen(false)} disabled={isBulkLoading}>
              Close
            </Button>
            {bulkRows.length > 0 && !bulkResults && (
              <Button variant="primary" onClick={handleBulkUpload} disabled={isBulkLoading}>
                {isBulkLoading ? 'Uploading...' : `Upload ${bulkRows.length} Rows`}
              </Button>
            )}
          </div>
        }
      >
        <div className="space-y-5">
          {/* Step 1: Download template */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <p className="text-sm font-semibold text-blue-800 mb-1">Step 1 — Download the template</p>
            <p className="text-xs text-blue-700 mb-3">
              Fill in the Excel template with your transaction data. Required columns: company_name, company_contact, company_address, driver_name, driver_iqama_id, vehicle_type, acquisition_cost, acquisition_date, from_location, to_location, rental_amount, rental_date.
            </p>
            <button
              onClick={downloadTemplate}
              className="text-sm bg-white border border-blue-400 text-blue-700 px-3 py-1.5 rounded hover:bg-blue-100 font-medium"
            >
              Download Template (.xlsx)
            </button>
          </div>

          {/* Step 2: Upload file */}
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-2">Step 2 — Select your filled Excel file</p>
            <input
              type="file"
              accept=".xlsx,.xls"
              onChange={handleExcelParse}
              className="block w-full text-sm text-gray-600 file:mr-3 file:py-1.5 file:px-3 file:rounded file:border file:border-gray-300 file:text-sm file:font-medium file:bg-gray-50 hover:file:bg-gray-100"
            />
          </div>

          {/* Preview parsed rows */}
          {bulkRows.length > 0 && !bulkResults && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">Preview — {bulkRows.length} row(s) detected</p>
              <div className="overflow-x-auto border border-gray-200 rounded-lg">
                <table className="w-full text-xs min-w-max">
                  <thead>
                    <tr className="bg-gray-100">
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">#</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Company</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Driver</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Iqama ID</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Vehicle Type</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Plate No</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Acq. Cost</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Acq. Date</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">From</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">To</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Rental Amt</th>
                      <th className="px-3 py-2 text-left font-semibold text-gray-600">Rental Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {bulkRows.map((row, i) => (
                      <tr key={i} className="border-t border-gray-100 hover:bg-gray-50">
                        <td className="px-3 py-2 text-gray-500">{i + 1}</td>
                        <td className="px-3 py-2">{row.company_name || '-'}</td>
                        <td className="px-3 py-2">{row.driver_name || '-'}</td>
                        <td className="px-3 py-2">{row.driver_iqama_id || '-'}</td>
                        <td className="px-3 py-2">{row.vehicle_type || '-'}</td>
                        <td className="px-3 py-2">{row.plate_no || '-'}</td>
                        <td className="px-3 py-2">{row.acquisition_cost || '-'}</td>
                        <td className="px-3 py-2">{row.acquisition_date || '-'}</td>
                        <td className="px-3 py-2">{row.from_location || '-'}</td>
                        <td className="px-3 py-2">{row.to_location || '-'}</td>
                        <td className="px-3 py-2">{row.rental_amount || '-'}</td>
                        <td className="px-3 py-2">{row.rental_date || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Upload results */}
          {bulkResults && (
            <div>
              <p className="text-sm font-semibold text-gray-700 mb-2">
                Results — {bulkResults.filter(r => r.status === 'success').length} succeeded, {bulkResults.filter(r => r.status === 'error').length} failed
              </p>
              <div className="space-y-1.5 max-h-60 overflow-y-auto">
                {bulkResults.map((r) => (
                  <div
                    key={r.row}
                    className={`flex items-start gap-2 px-3 py-2 rounded text-xs ${r.status === 'success' ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-800'}`}
                  >
                    <span className="font-semibold shrink-0">Row {r.row}:</span>
                    {r.status === 'success'
                      ? <span>Created — Rental Code: <strong>{r.rental_code}</strong> | Receipts: {r.receipt_codes?.acquisition}, {r.receipt_codes?.rental}</span>
                      : <span>{r.message}</span>
                    }
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Modal>

      {/* View Transaction Modal */}
      <Modal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        title="Transaction Details"
        size="lg"
        footer={
          <div className="flex gap-3">
            <Button variant="primary" onClick={() => handleExportOne(viewData)} disabled={!viewData}>
              Export
            </Button>
            <Button variant="secondary" onClick={() => setIsViewModalOpen(false)}>
              Close
            </Button>
          </div>
        }
      >
        {viewData && (
          <div className="space-y-6">
            {/* General Info */}
            <div className="border-b pb-4">
              <h3 className="text-lg font-semibold text-gray-800 mb-3">General Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Rental Code</p>
                  <p className="text-base font-medium text-gray-900">{viewData.rental_code || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Vehicle Type</p>
                  <p className="text-base font-medium text-gray-900">{viewData.vehicle_type || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">From Location</p>
                  <p className="text-base font-medium text-gray-900">{viewData.from_location || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">To Location</p>
                  <p className="text-base font-medium text-gray-900">{viewData.to_location || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Status</p>
                  <p className="text-base font-medium text-gray-900">{viewData.status || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Purchase Date</p>
                  <p className="text-base font-medium text-gray-900">
                    {viewData.payments?.acquisition?.transaction_date
                      ? new Date(viewData.payments.acquisition.transaction_date).toLocaleDateString()
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Company Info */}
            <div className="border-b pb-4">
              <h3 className="text-lg font-semibold text-gray-800 mb-3">Company Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Company Name</p>
                  <p className="text-base font-medium text-gray-900">{viewData.company?.name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Company Code</p>
                  <p className="text-base font-medium text-gray-900">{viewData.company?.company_code || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Contact</p>
                  <p className="text-base font-medium text-gray-900">{viewData.company?.contact || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="text-base font-medium text-gray-900">
                    {viewData.company?.phone_country_code && viewData.company?.phone_number
                      ? `${viewData.company.phone_country_code} ${viewData.company.phone_number}`
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Driver Info */}
            <div className="border-b pb-4">
              <h3 className="text-lg font-semibold text-gray-800 mb-3">Driver Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Driver Name</p>
                  <p className="text-base font-medium text-gray-900">{viewData.driver?.name || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Driver Code</p>
                  <p className="text-base font-medium text-gray-900">{viewData.driver?.driver_code || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Iqama ID</p>
                  <p className="text-base font-medium text-gray-900">{viewData.driver?.iqama_id || 'N/A'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Phone</p>
                  <p className="text-base font-medium text-gray-900">
                    {viewData.driver?.phone_country_code && viewData.driver?.phone_number
                      ? `${viewData.driver.phone_country_code} ${viewData.driver.phone_number}`
                      : 'N/A'}
                  </p>
                </div>
              </div>
            </div>

            {/* Agent Info */}
            {viewData.agent && (
              <div className="border-b pb-4">
                <h3 className="text-lg font-semibold text-gray-800 mb-3">Agent Information</h3>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-gray-600">Agent Name</p>
                    <p className="text-base font-medium text-gray-900">{viewData.agent.name || 'N/A'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-gray-600">Phone</p>
                    <p className="text-base font-medium text-gray-900">
                      {viewData.agent.phone_country_code && viewData.agent.phone_number
                        ? `${viewData.agent.phone_country_code} ${viewData.agent.phone_number}`
                        : 'N/A'}
                    </p>
                  </div>
                  {viewData.agent.email && (
                    <div>
                      <p className="text-sm text-gray-600">Email</p>
                      <p className="text-base font-medium text-gray-900">{viewData.agent.email}</p>
                    </div>
                  )}
                  {viewData.agent.location && (
                    <div>
                      <p className="text-sm text-gray-600">Location</p>
                      <p className="text-base font-medium text-gray-900">{viewData.agent.location}</p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Financial Info */}
            <div>
              <h3 className="text-lg font-semibold text-gray-800 mb-3">Financial Information</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-sm text-gray-600">Revenue (Acquisition Payment)</p>
                  <p className="text-base font-medium text-green-600">
                    {viewData.payments?.acquisition?.total_amount
                      ? `${viewData.payments.acquisition.total_amount.toLocaleString()} SR`
                      : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Cost (Rental Payment)</p>
                  <p className="text-base font-medium text-red-600">
                    {viewData.payments?.rental?.total_amount
                      ? `${viewData.payments.rental.total_amount.toLocaleString()} SR`
                      : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Net Profit/Loss</p>
                  <p className={`text-base font-bold ${
                    (viewData.payments?.acquisition?.total_amount || 0) - (viewData.payments?.rental?.total_amount || 0) >= 0
                      ? 'text-green-600'
                      : 'text-red-600'
                  }`}>
                    {viewData.payments?.acquisition && viewData.payments?.rental
                      ? `${((viewData.payments.acquisition.total_amount || 0) - (viewData.payments.rental.total_amount || 0)).toLocaleString()} SR`
                      : 'N/A'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-600">Rental Date</p>
                  <p className="text-base font-medium text-gray-900">
                    {viewData.rental_date ? formatDate(viewData.rental_date) : 'N/A'}
                  </p>
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>

    </div>
  );
}
