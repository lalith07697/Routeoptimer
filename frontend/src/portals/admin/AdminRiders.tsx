import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Plus, Truck, Star, Package, Wifi, WifiOff, X, User, Phone, Car,
  Calendar, Briefcase, MapPin, Hash, Shield, ChevronRight, Loader2
} from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../../services/api';
import toast from 'react-hot-toast';

const vehicleTypes = [
  { value: 'BIKE', label: '🏍️ Bike', description: 'Up to 10kg' },
  { value: 'SCOOTER', label: '🛵 Scooter', description: 'Up to 20kg' },
  { value: 'CAR', label: '🚗 Car', description: 'Up to 100kg' },
  { value: 'VAN', label: '🚐 Van', description: 'Up to 500kg' },
  { value: 'TRUCK', label: '🚛 Truck', description: 'Up to 2000kg' },
];

const createRiderSchema = z.object({
  // Personal
  name: z.string().min(2, 'Full name required (min 2 chars)'),
  age: z.number({ invalid_type_error: 'Age must be a number' }).min(18, 'Must be 18+').max(65, 'Must be under 65'),
  phone: z.string().min(10, 'Valid phone number required'),
  email: z.string().email('Invalid email address'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  // Employment
  employmentStatus: z.enum(['ACTIVE', 'ON_LEAVE', 'INACTIVE']),
  dateJoined: z.string().min(1, 'Date joined required'),
  experience: z.number({ invalid_type_error: 'Experience must be a number' }).min(0).optional(),
  // Vehicle
  vehicleType: z.enum(['BIKE', 'SCOOTER', 'CAR', 'VAN', 'TRUCK']),
  vehicleNumber: z.string().min(1, 'Vehicle number required'),
  licenseNumber: z.string().min(1, 'License number required'),
  vehicleCapacity: z.number({ invalid_type_error: 'Must be a number' }).optional(),
  // Location
  currentAddress: z.string().min(5, 'Address required (min 5 chars)'),
});
type CreateRiderForm = z.infer<typeof createRiderSchema>;

type FormSection = 'personal' | 'employment' | 'vehicle' | 'location';

const sections: { id: FormSection; label: string; icon: any }[] = [
  { id: 'personal', label: 'Personal', icon: User },
  { id: 'employment', label: 'Employment', icon: Briefcase },
  { id: 'vehicle', label: 'Vehicle', icon: Car },
  { id: 'location', label: 'Location', icon: MapPin },
];

const statusBadge: Record<string, string> = {
  ACTIVE: 'badge-green',
  ON_LEAVE: 'badge-orange',
  INACTIVE: 'badge-gray',
};

export default function AdminRiders() {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [activeSection, setActiveSection] = useState<FormSection>('personal');
  const [search, setSearch] = useState('');

  const { data: riders, isLoading } = useQuery({
    queryKey: ['admin-riders'],
    queryFn: () => api.get('/admin/riders').then(r => r.data.data),
  });

  const {
    register, handleSubmit, reset, watch, formState: { errors },
  } = useForm<CreateRiderForm>({
    resolver: zodResolver(createRiderSchema),
    defaultValues: {
      vehicleType: 'BIKE',
      employmentStatus: 'ACTIVE',
      dateJoined: new Date().toISOString().split('T')[0],
    },
  });

  const selectedVehicle = watch('vehicleType');

  const createMutation = useMutation({
    mutationFn: (data: CreateRiderForm) => api.post('/admin/riders', data),
    onSuccess: () => {
      toast.success('Rider created successfully! 🛵');
      queryClient.invalidateQueries({ queryKey: ['admin-riders'] });
      setShowCreate(false);
      reset();
      setActiveSection('personal');
    },
    onError: (err: any) => toast.error(err.response?.data?.message || 'Failed to create rider'),
  });

  const filteredRiders = (riders || []).filter((r: any) =>
    r.name?.toLowerCase().includes(search.toLowerCase()) ||
    r.phone?.includes(search) ||
    r.vehicleNumber?.toLowerCase().includes(search.toLowerCase()) ||
    r.employeeId?.toLowerCase().includes(search.toLowerCase())
  );

  const nextSection = () => {
    const idx = sections.findIndex(s => s.id === activeSection);
    if (idx < sections.length - 1) setActiveSection(sections[idx + 1].id);
  };
  const prevSection = () => {
    const idx = sections.findIndex(s => s.id === activeSection);
    if (idx > 0) setActiveSection(sections[idx - 1].id);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Rider Management</h1>
          <p className="text-slate-500 dark:text-slate-400 text-sm mt-1">
            {riders?.length || 0} registered riders
          </p>
        </div>
        <button onClick={() => { setShowCreate(true); setActiveSection('personal'); }} className="btn-primary flex items-center gap-2">
          <Plus size={16} /> Add Rider
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <input
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, phone, vehicle number, employee ID..."
          className="input pl-10 py-2.5"
        />
        <svg className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" width="16" height="16" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M11 19a8 8 0 100-16 8 8 0 000 16z" /></svg>
      </div>

      {/* Riders Grid */}
      {isLoading ? (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3, 4, 5, 6].map(i => <div key={i} className="card p-6 h-52 shimmer" />)}
        </div>
      ) : filteredRiders.length === 0 ? (
        <div className="card p-12 text-center">
          <Truck size={48} className="mx-auto text-slate-300 dark:text-slate-600 mb-4" />
          <p className="text-slate-600 dark:text-slate-400 font-medium">No riders found</p>
          <p className="text-slate-400 text-sm mt-1">Add your first rider to get started</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredRiders.map((rider: any, i: number) => (
            <motion.div
              key={rider.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.04 }}
              className="card-hover p-5"
            >
              {/* Top */}
              <div className="flex items-start justify-between mb-4">
                <div className="flex items-center gap-3">
                  <div className="relative">
                    {rider.avatarUrl ? (
                      <img src={rider.avatarUrl} alt={rider.name} className="w-12 h-12 rounded-2xl object-cover" />
                    ) : (
                      <div className="w-12 h-12 rounded-2xl gradient-brand flex items-center justify-center text-white font-bold text-lg">
                        {rider.name?.charAt(0).toUpperCase()}
                      </div>
                    )}
                    <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-800 ${rider.isOnline ? 'bg-emerald-500' : 'bg-slate-300'}`} />
                  </div>
                  <div>
                    <p className="font-semibold text-slate-900 dark:text-white">{rider.name}</p>
                    <p className="text-slate-400 text-xs">{rider.employeeId || 'No ID'}</p>
                  </div>
                </div>
                <span className={`badge ${statusBadge[rider.employmentStatus] || 'badge-gray'} text-xs`}>
                  {rider.employmentStatus || 'ACTIVE'}
                </span>
              </div>

              {/* Stats */}
              <div className="grid grid-cols-2 gap-2 mb-3">
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Car size={13} className="text-slate-400" />
                  <span className="text-xs">{vehicleTypes.find(v => v.value === rider.vehicleType)?.label || rider.vehicleType}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Phone size={13} className="text-slate-400" />
                  <span className="text-xs truncate">{rider.phone}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Star size={13} className="text-yellow-500 fill-yellow-500" />
                  <span className="text-xs">{rider.rating?.toFixed(1) || '5.0'}</span>
                </div>
                <div className="flex items-center gap-1.5 text-slate-600 dark:text-slate-400">
                  <Package size={13} className="text-slate-400" />
                  <span className="text-xs">{rider.totalDeliveries} delivered</span>
                </div>
              </div>

              {/* Vehicle Number & License */}
              <div className="flex gap-2">
                {rider.vehicleNumber && (
                  <span className="px-2 py-1 rounded-lg bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700 text-xs font-mono text-slate-600 dark:text-slate-400">
                    {rider.vehicleNumber}
                  </span>
                )}
                {rider.licenseNumber && (
                  <span className="px-2 py-1 rounded-lg bg-blue-50 dark:bg-blue-900/20 text-xs font-mono text-blue-600 dark:text-blue-400">
                    {rider.licenseNumber}
                  </span>
                )}
              </div>

              {/* Online indicator */}
              <div className={`mt-3 flex items-center gap-1.5 text-xs font-medium ${rider.isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'}`}>
                {rider.isOnline ? <Wifi size={12} /> : <WifiOff size={12} />}
                {rider.isOnline ? 'Online' : 'Offline'}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Create Rider Modal */}
      <AnimatePresence>
        {showCreate && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="card w-full max-w-xl my-4"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between p-6 border-b border-slate-100 dark:border-slate-700">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-lg">Add New Rider</h3>
                  <p className="text-slate-500 text-sm mt-0.5">Fill all sections to create a rider account</p>
                </div>
                <button
                  onClick={() => { setShowCreate(false); reset(); }}
                  className="w-8 h-8 rounded-full hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center text-slate-400"
                >
                  <X size={16} />
                </button>
              </div>

              {/* Section Tabs */}
              <div className="flex px-6 pt-4 gap-1 overflow-x-auto">
                {sections.map((s, i) => (
                  <button
                    key={s.id}
                    onClick={() => setActiveSection(s.id)}
                    className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-medium transition-all flex-shrink-0 ${
                      activeSection === s.id
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    <s.icon size={12} />
                    {s.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSubmit(d => createMutation.mutate(d))}>
                <div className="p-6 space-y-4 min-h-64">
                  {/* Personal Section */}
                  {activeSection === 'personal' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <div className="col-span-2">
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Full Name *</label>
                          <div className="relative">
                            <User size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input {...register('name')} className="input pl-9 py-2.5" placeholder="e.g. Arjun Kumar" />
                          </div>
                          {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Age *</label>
                          <input {...register('age', { valueAsNumber: true })} type="number" min="18" max="65" className="input py-2.5" placeholder="28" />
                          {errors.age && <p className="text-red-500 text-xs mt-1">{errors.age.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Phone *</label>
                          <div className="relative">
                            <Phone size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input {...register('phone')} className="input pl-9 py-2.5" placeholder="+91-9876543210" />
                          </div>
                          {errors.phone && <p className="text-red-500 text-xs mt-1">{errors.phone.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Email *</label>
                          <input {...register('email')} type="email" className="input py-2.5" placeholder="rider@company.com" />
                          {errors.email && <p className="text-red-500 text-xs mt-1">{errors.email.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Password *</label>
                          <input {...register('password')} type="password" className="input py-2.5" placeholder="Min 8 characters" />
                          {errors.password && <p className="text-red-500 text-xs mt-1">{errors.password.message}</p>}
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Employment Section */}
                  {activeSection === 'employment' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 flex items-center gap-2">
                        <Hash size={14} className="text-blue-500" />
                        <div>
                          <p className="text-xs font-medium text-blue-700 dark:text-blue-300">Employee ID</p>
                          <p className="text-xs text-blue-600 dark:text-blue-400">Auto-generated on creation</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Date Joined *</label>
                          <div className="relative">
                            <Calendar size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input {...register('dateJoined')} type="date" className="input pl-9 py-2.5" />
                          </div>
                          {errors.dateJoined && <p className="text-red-500 text-xs mt-1">{errors.dateJoined.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Employment Status *</label>
                          <select {...register('employmentStatus')} className="input py-2.5">
                            <option value="ACTIVE">Active</option>
                            <option value="ON_LEAVE">On Leave</option>
                            <option value="INACTIVE">Inactive</option>
                          </select>
                        </div>
                        <div className="col-span-2">
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                            Experience (years) <span className="text-slate-400 font-normal">(optional)</span>
                          </label>
                          <input {...register('experience', { valueAsNumber: true })} type="number" min="0" max="50" className="input py-2.5" placeholder="e.g. 3" />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Vehicle Section */}
                  {activeSection === 'vehicle' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <div>
                        <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2 block">Vehicle Category *</label>
                        <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">
                          {vehicleTypes.map(v => (
                            <label
                              key={v.value}
                              className={`cursor-pointer p-2 rounded-xl border-2 text-center transition-all ${
                                selectedVehicle === v.value
                                  ? 'border-blue-500 bg-blue-50 dark:bg-blue-900/20'
                                  : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                              }`}
                            >
                              <input {...register('vehicleType')} type="radio" value={v.value} className="sr-only" />
                              <div className="text-lg">{v.label.split(' ')[0]}</div>
                              <div className="text-xs font-medium text-slate-700 dark:text-slate-300 mt-1">{v.label.split(' ')[1]}</div>
                              <div className="text-[10px] text-slate-400 mt-0.5 hidden sm:block">{v.description}</div>
                            </label>
                          ))}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Vehicle Number *</label>
                          <div className="relative">
                            <Car size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input {...register('vehicleNumber')} className="input pl-9 py-2.5 font-mono uppercase" placeholder="KA-01-AB-1234" />
                          </div>
                          {errors.vehicleNumber && <p className="text-red-500 text-xs mt-1">{errors.vehicleNumber.message}</p>}
                        </div>
                        <div>
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">License Number *</label>
                          <div className="relative">
                            <Shield size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                            <input {...register('licenseNumber')} className="input pl-9 py-2.5 font-mono" placeholder="DL-1234567890" />
                          </div>
                          {errors.licenseNumber && <p className="text-red-500 text-xs mt-1">{errors.licenseNumber.message}</p>}
                        </div>
                        <div className="col-span-2">
                          <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">
                            Vehicle Capacity (kg) <span className="text-slate-400 font-normal">(optional)</span>
                          </label>
                          <input {...register('vehicleCapacity', { valueAsNumber: true })} type="number" min="0" className="input py-2.5" placeholder="e.g. 50" />
                        </div>
                      </div>
                    </motion.div>
                  )}

                  {/* Location Section */}
                  {activeSection === 'location' && (
                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} className="space-y-4">
                      <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-900/20 border border-emerald-100 dark:border-emerald-800">
                        <p className="text-emerald-700 dark:text-emerald-300 text-xs font-medium flex items-center gap-2">
                          <MapPin size={12} /> Address will be auto-converted to GPS coordinates
                        </p>
                      </div>
                      <div>
                        <label className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-1 block">Current Address *</label>
                        <textarea
                          {...register('currentAddress')}
                          className="input py-2.5 h-28 resize-none"
                          placeholder="e.g. 12 MG Road, Koramangala, Bangalore, Karnataka 560001"
                        />
                        {errors.currentAddress && <p className="text-red-500 text-xs mt-1">{errors.currentAddress.message}</p>}
                        <p className="text-slate-400 text-xs mt-1">Enter full address for accurate geocoding</p>
                      </div>
                    </motion.div>
                  )}
                </div>

                {/* Modal Footer */}
                <div className="px-6 pb-6 flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={prevSection}
                    disabled={activeSection === 'personal'}
                    className="btn-secondary disabled:opacity-30"
                  >
                    ← Back
                  </button>

                  {activeSection !== 'location' ? (
                    <button type="button" onClick={nextSection} className="btn-primary flex items-center gap-2">
                      Next <ChevronRight size={16} />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={createMutation.isPending}
                      className="btn-primary flex items-center gap-2 disabled:opacity-60"
                    >
                      {createMutation.isPending ? (
                        <><Loader2 size={16} className="animate-spin" /> Creating...</>
                      ) : (
                        'Create Rider Account 🛵'
                      )}
                    </button>
                  )}
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
