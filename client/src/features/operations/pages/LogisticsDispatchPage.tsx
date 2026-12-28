import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import api from '@/api/client';
import { BRAND, getActiveVertical } from '@/lib/brand';
import PageHeader from '@/components/shared/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { formatCurrency, formatDate, getStatusColor } from '@/lib/utils';
import { showToast } from '@/lib/toast';
import {
  Truck,
  CheckCircle2,
  ShieldCheck,
  Package,
  Clock,
  ArrowLeft,
  Loader2,
  Lock,
  Send,
} from 'lucide-react';

interface LogisticsPO {
  id: string;
  orderNumber: string;
  createdAt: string;
  deliveredAt?: string | null;
  totalAmount: number;
  status: string;
  orderType: string;
  program: string;
  depositReceiptNo: string;
  depositAmount: number;
  paymentMode: string;
  paymentRef: string;
  depositDate: string;
  paymentVerified: boolean;
  paymentVerifiedAt?: string;
  paymentVerifiedBy?: string;
  transporter: string;
  trackingNumber: string;
  estimatedDeliveryDate: string;
  noOfBoxes: number;
  dispatchRemarks?: string;
}

export default function LogisticsDispatchPage() {
  const [orders, setOrders] = useState<LogisticsPO[]>([]);
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [dispatchModalOrder, setDispatchModalOrder] = useState<LogisticsPO | null>(null);
  const [dispatchSubmitting, setDispatchSubmitting] = useState(false);

  const [transporter, setTransporter] = useState('Blue Dart Logistics');
  const [trackingNumber, setTrackingNumber] = useState('');
  const [estimatedDeliveryDate, setEstimatedDeliveryDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 5);
    return d.toISOString().split('T')[0];
  });
  const [noOfBoxes, setNoOfBoxes] = useState(4);
  const [dispatchRemarks, setDispatchRemarks] = useState('');

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const res = await api.get('/operations/purchase-orders');
      const rows = res.data?.data || res.data || [];
      if (Array.isArray(rows)) {
        const mapped: LogisticsPO[] = rows.map((p: any) => {
          const parsed = typeof p.items === 'string' ? JSON.parse(p.items) : (p.items || {});
          const meta = Array.isArray(parsed) ? {} : (parsed || {});
          const statusStr = String(p.status || 'SUBMITTED').toUpperCase();
          const alreadyVerified =
            Boolean(meta.paymentVerified) ||
            statusStr === 'APPROVED' ||
            statusStr === 'DISPATCHED' ||
            statusStr === 'DELIVERED';
          return {
            id: p.id,
            orderNumber: p.orderNumber,
            createdAt: p.createdAt,
            deliveredAt: p.deliveredAt,
            totalAmount: Number(p.totalAmount || 0),
            status: statusStr,
            orderType: meta.orderType || 'Welcome Kit',
            program: meta.program || 'All Programs',
            depositReceiptNo: meta.depositReceiptNo || '—',
            depositAmount: Number(meta.depositAmount || p.totalAmount || 0),
            paymentMode: meta.paymentMode || 'Online Transfer / NEFT',
            paymentRef: meta.paymentRef || '—',
            depositDate: meta.depositDate || (p.createdAt ? String(p.createdAt).split('T')[0] : '—'),
            paymentVerified: alreadyVerified,
            paymentVerifiedAt: meta.paymentVerifiedAt,
            paymentVerifiedBy: meta.paymentVerifiedBy,
            transporter: meta.transporter || 'Pending Dispatch',
            trackingNumber: meta.trackingNumber || '—',
            estimatedDeliveryDate: meta.estimatedDeliveryDate || 'Pending Dispatch',
            noOfBoxes: Number(meta.noOfBoxes || 0),
            dispatchRemarks: meta.dispatchRemarks || '',
          };
        });
        setOrders(mapped);
      }
    } catch (err) {
      console.warn('Could not load logistics orders:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleVerifyPayment = async (order: LogisticsPO) => {
    setVerifyingId(order.id);
    try {
      await api.put(`/operations/purchase-orders/${order.id}/verify-payment`, {
        verifiedBy: 'Suryadhi Learning Pvt. Ltd. (Mother Company Accounts)',
        remarks: `Verified payment receipt ${order.depositReceiptNo}`,
      });
      showToast(`Payment receipt ${order.depositReceiptNo} verified! Dispatch unlocked.`, 'success');
      await fetchOrders();
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Failed to verify payment receipt', 'error');
    } finally {
      setVerifyingId(null);
    }
  };

  const openDispatchModal = (order: LogisticsPO) => {
    setDispatchModalOrder(order);
    setTransporter(
      order.transporter && !order.transporter.startsWith('Pending')
        ? order.transporter
        : 'Blue Dart Logistics'
    );
    setTrackingNumber(
      order.trackingNumber && order.trackingNumber !== '—'
        ? order.trackingNumber
        : `LR-${Math.floor(100000 + Math.random() * 900000)}`
    );
    setEstimatedDeliveryDate(
      order.estimatedDeliveryDate && !order.estimatedDeliveryDate.startsWith('Pending')
        ? order.estimatedDeliveryDate
        : new Date(Date.now() + 5 * 86400000).toISOString().split('T')[0]
    );
    setNoOfBoxes(order.noOfBoxes > 0 ? order.noOfBoxes : 4);
    setDispatchRemarks(order.dispatchRemarks || '');
  };

  const handleDispatchSubmit = async (e: React.FormEvent, markDelivered = false) => {
    e.preventDefault();
    if (!dispatchModalOrder) return;
    if (!trackingNumber.trim()) {
      showToast('Please enter a logistics tracking / LR number', 'error');
      return;
    }
    setDispatchSubmitting(true);
    try {
      await api.put(`/operations/purchase-orders/${dispatchModalOrder.id}/dispatch`, {
        transporter,
        trackingNumber: trackingNumber.trim(),
        estimatedDeliveryDate,
        noOfBoxes,
        remarks: dispatchRemarks,
        status: markDelivered ? 'DELIVERED' : 'DISPATCHED',
      });
      showToast(
        markDelivered
          ? `Order ${dispatchModalOrder.orderNumber} marked as Delivered!`
          : `Order ${dispatchModalOrder.orderNumber} packed & dispatched with tracking ${trackingNumber}!`,
        'success'
      );
      setDispatchModalOrder(null);
      await fetchOrders();
    } catch (err: any) {
      showToast(err?.response?.data?.error || 'Failed to update dispatch details', 'error');
    } finally {
      setDispatchSubmitting(false);
    }
  };

  const verifiedCount = orders.filter((o) => o.paymentVerified).length;
  const dispatchedCount = orders.filter((o) => o.status === 'DISPATCHED' || o.status === 'DELIVERED').length;
  const pendingVerificationCount = orders.filter((o) => !o.paymentVerified).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Logistics & Dispatch (Mother Company)"
        description={`Suryadhi Learning Pvt. Ltd. — Verify center payment receipts before packing & dispatching ${getActiveVertical().name} POs.`}
      >
        <Link to="/operations/purchase">
          <Button variant="outline" size="sm" className="gap-1.5">
            <ArrowLeft className="h-4 w-4" /> Center Purchase Orders
          </Button>
        </Link>
      </PageHeader>

      {/* Mother Company Banner */}
      <div className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="h-14 w-32 rounded-lg bg-white border border-border p-1.5 flex items-center justify-center shrink-0">
            <img
              src={BRAND.logoSrc}
              alt={BRAND.companyName}
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.dataset.fallback) {
                  img.dataset.fallback = '1';
                  img.src = '/logos/suryadhi-learning.png';
                }
              }}
              className="max-h-full max-w-full object-contain"
            />
          </div>
          <div>
            <h3 className="text-sm font-bold text-foreground">{BRAND.companyName} — Central Dispatch Hub</h3>
            <p className="text-xs text-muted-foreground">
              Rule: Dispatch & tracking entry is unlocked only after Mother Company verifies the center&apos;s payment receipt.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-xs">
          <Badge variant="outline" className="bg-amber-500/10 text-amber-600 border-amber-500/30">
            Pending Payment Verification: {pendingVerificationCount}
          </Badge>
          <Badge variant="outline" className="bg-blue-500/10 text-blue-600 border-blue-500/30">
            Verified: {verifiedCount}
          </Badge>
          <Badge variant="outline" className="bg-emerald-500/10 text-emerald-600 border-emerald-500/30">
            Dispatched / Delivered: {dispatchedCount}
          </Badge>
        </div>
      </div>

      {/* Orders Table */}
      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <div className="p-10 flex items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading dispatch queue...
            </div>
          ) : orders.length === 0 ? (
            <div className="p-10 text-center text-sm text-muted-foreground">
              No purchase orders found. Create a PO from the Center Purchase Order module first.
            </div>
          ) : (
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-border bg-muted/50 text-left">
                  <th className="p-3 font-semibold">PO Number</th>
                  <th className="p-3 font-semibold">Order Head ({getActiveVertical().short})</th>
                  <th className="p-3 font-semibold text-right">Amount</th>
                  <th className="p-3 font-semibold">Payment Receipt</th>
                  <th className="p-3 font-semibold">Verification Status</th>
                  <th className="p-3 font-semibold">Logistics & Tracking</th>
                  <th className="p-3 font-semibold">Expected Delivery</th>
                  <th className="p-3 font-semibold">PO Status</th>
                  <th className="p-3 font-semibold text-right">Mother Company Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {orders.map((order) => (
                  <tr key={order.id} className="hover:bg-muted/30">
                    <td className="p-3 font-mono font-bold text-primary">{order.orderNumber}</td>
                    <td className="p-3">
                      <div className="font-medium text-foreground">{order.orderType}</div>
                      <div className="text-[11px] text-muted-foreground">{order.program} • {formatDate(order.createdAt)}</div>
                    </td>
                    <td className="p-3 text-right font-mono font-semibold">{formatCurrency(order.totalAmount)}</td>
                    <td className="p-3">
                      <div className="font-mono font-semibold text-foreground">{order.depositReceiptNo}</div>
                      <div className="text-[11px] text-muted-foreground">{order.paymentMode} ({order.paymentRef})</div>
                    </td>
                    <td className="p-3">
                      {order.paymentVerified ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/15 text-emerald-600">
                          <ShieldCheck className="h-3.5 w-3.5" /> Payment Verified
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/15 text-amber-600">
                          <Clock className="h-3.5 w-3.5" /> Awaiting Verification
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <div className="font-medium">{order.transporter}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        Tracking: {order.trackingNumber} {order.noOfBoxes > 0 ? `• ${order.noOfBoxes} boxes` : ''}
                      </div>
                    </td>
                    <td className="p-3">{order.estimatedDeliveryDate}</td>
                    <td className="p-3">
                      <Badge className={getStatusColor(order.status)}>{order.status}</Badge>
                    </td>
                    <td className="p-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {!order.paymentVerified ? (
                          <Button
                            size="sm"
                            variant="outline"
                            disabled={verifyingId === order.id}
                            onClick={() => handleVerifyPayment(order)}
                            className="h-7 text-xs gap-1 border-emerald-500/50 text-emerald-600 hover:bg-emerald-500/10"
                          >
                            {verifyingId === order.id ? (
                              <Loader2 className="h-3 w-3 animate-spin" />
                            ) : (
                              <CheckCircle2 className="h-3 w-3" />
                            )}
                            Verify Payment
                          </Button>
                        ) : null}

                        <Button
                          size="sm"
                          disabled={!order.paymentVerified}
                          onClick={() => openDispatchModal(order)}
                          className="h-7 text-xs gap-1"
                          title={
                            order.paymentVerified
                              ? 'Enter logistics tracking & dispatch'
                              : 'Verify payment receipt before dispatching'
                          }
                        >
                          {!order.paymentVerified ? (
                            <Lock className="h-3 w-3" />
                          ) : (
                            <Truck className="h-3 w-3" />
                          )}
                          {order.status === 'DISPATCHED' || order.status === 'DELIVERED'
                            ? 'Update Tracking'
                            : 'Pack & Dispatch'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {/* Dispatch Modal */}
      {dispatchModalOrder && (
        <Dialog open={!!dispatchModalOrder} onOpenChange={() => setDispatchModalOrder(null)}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2 text-base">
                <Package className="h-4 w-4 text-primary" />
                Dispatch Order — {dispatchModalOrder.orderNumber}
              </DialogTitle>
            </DialogHeader>

            <form onSubmit={(e) => handleDispatchSubmit(e, false)} className="space-y-4 text-xs">
              <div className="rounded-lg bg-muted/50 border border-border p-3 flex items-center justify-between">
                <div>
                  <div className="font-semibold text-foreground">{dispatchModalOrder.orderType}</div>
                  <div className="text-muted-foreground">
                    Payment Receipt: <span className="font-mono">{dispatchModalOrder.depositReceiptNo}</span> (Verified)
                  </div>
                </div>
                <div className="font-mono font-bold text-primary">{formatCurrency(dispatchModalOrder.totalAmount)}</div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Transporter / Courier</label>
                  <select
                    value={transporter}
                    onChange={(e) => setTransporter(e.target.value)}
                    className="w-full h-9 rounded-md border border-input bg-background px-3 text-xs"
                  >
                    <option value="Blue Dart Logistics">Blue Dart Logistics</option>
                    <option value="DTDC Express Courier">DTDC Express Courier</option>
                    <option value="TCI Freight Lines">TCI Freight Lines</option>
                    <option value="VRL Logistics Cargo">VRL Logistics Cargo</option>
                    <option value="Trackon Courier Service">Trackon Courier Service</option>
                    <option value="Direct Center Pickup">Direct Center Pickup</option>
                  </select>
                </div>

                <div>
                  <label className="block font-semibold mb-1">Tracking / LR Number *</label>
                  <Input
                    value={trackingNumber}
                    onChange={(e) => setTrackingNumber(e.target.value)}
                    placeholder="e.g. LR-998812"
                    className="h-9 text-xs font-mono"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Expected Delivery Date *</label>
                  <Input
                    type="date"
                    value={estimatedDeliveryDate}
                    onChange={(e) => setEstimatedDeliveryDate(e.target.value)}
                    className="h-9 text-xs"
                    required
                  />
                </div>

                <div>
                  <label className="block font-semibold mb-1">Number of Packed Boxes</label>
                  <Input
                    type="number"
                    min={1}
                    value={noOfBoxes}
                    onChange={(e) => setNoOfBoxes(Number(e.target.value))}
                    className="h-9 text-xs font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1">Dispatch Remarks</label>
                <Input
                  value={dispatchRemarks}
                  onChange={(e) => setDispatchRemarks(e.target.value)}
                  placeholder="Packing & courier notes shown to center..."
                  className="h-9 text-xs"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setDispatchModalOrder(null)}>
                  Cancel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={dispatchSubmitting}
                  onClick={(e) => handleDispatchSubmit(e, true)}
                >
                  Mark Delivered
                </Button>
                <Button type="submit" size="sm" disabled={dispatchSubmitting} className="gap-1.5">
                  {dispatchSubmitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
                  Save & Dispatch
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
