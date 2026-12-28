import prisma from '../../config/database';
import { AppError } from '../../middleware/errorHandler';
import { createAuditLog, getNextSequenceNumber, roundCurrency } from '../../utils/helpers';
import { Decimal } from '@prisma/client/runtime/library';
import {
  CalculateFeeInput,
  CreateReceiptInput,
  DepositInput,
  ConvertPaymentInput,
  ConvertBulkPaymentInput,
} from './schema';

export function formatInvoiceNumber(inv?: string | null, brandCode = 'SNK'): string {
  if (!inv || inv === 'Not Generated' || inv === 'N/A') return `${brandCode}/3201/0001/2026`;
  const str = inv.trim().replace(/^INV[-_/]/i, '');
  const parts = str.split('/');
  if (parts.length >= 4) {
    const schoolDigits = parts[1].replace(/[^0-9]/g, '');
    const schoolCode = schoolDigits ? schoolDigits.slice(-4).padStart(4, '0') : '3201';
    const seqDigits = parts[2].replace(/[^0-9]/g, '');
    const seq = seqDigits ? seqDigits.slice(-4).padStart(4, '0') : '0001';
    let year = parts[3].replace(/[^0-9]/g, '');
    if (year.length === 4 && (year.startsWith('26') || year === '2627')) year = '2026';
    else if (year.length === 4 && year.startsWith('24')) year = '2024';
    else if (year.length === 4 && year.startsWith('25')) year = '2025';
    else if (year.length === 2) year = `20${year}`;
    else if (!year) year = '2026';
    return `${brandCode}/${schoolCode}/${seq}/${year}`;
  }
  const allNums = str.replace(/[^0-9]/g, '');
  const seq = allNums ? allNums.slice(-4).padStart(4, '0') : '0001';
  return `${brandCode}/3201/${seq}/2026`;
}

export class FeeService {
  /**
   * Calculate fee breakup for a program + admission date + discount
   * Matches the original Invoice Calculator tool
   */
  async calculateFee(schoolId: string, input: CalculateFeeInput) {
    // 1. Resolve program by ID or Name (case-insensitive, convert Euro -> Sunoia)
    let program = await prisma.program.findFirst({
      where: {
        OR: [
          { id: input.programId },
          { name: { equals: input.programId, mode: 'insensitive' } },
          { shortName: { equals: input.programId, mode: 'insensitive' } },
        ],
      },
    });

    if (!program && input.programId.toLowerCase().includes('euro')) {
      const isSenior = input.programId.toLowerCase().includes('senior');
      program = await prisma.program.findFirst({
        where: { name: isSenior ? 'SUNOIA Senior' : 'SUNOIA Junior' },
      });
    }

    const targetProgramId = program ? program.id : input.programId;

    let feeStructures = await prisma.feeStructure.findMany({
      where: {
        ...(schoolId ? { schoolId } : {}),
        programId: targetProgramId,
        isActive: true,
      },
      orderBy: { feeType: 'asc' },
    });

    if (feeStructures.length === 0) {
      // Try without schoolId
      feeStructures = await prisma.feeStructure.findMany({
        where: {
          programId: targetProgramId,
          isActive: true,
        },
        orderBy: { feeType: 'asc' },
      });
    }

    // Fallback standard rate card if database records aren't populated yet
    if (feeStructures.length === 0) {
      const progName = program?.name || input.programId || 'Play Group';
      const clean = progName.toLowerCase();
      let reg = 6950, term = 5500, tuition = 9500, homeSunny = 5900, uniforms = 0;
      if (clean.includes('nurse')) { reg = 7500; term = 6000; tuition = 11000; homeSunny = 6500; uniforms = 0; }
      else if (clean.includes('junior') || clean.includes('jr')) { reg = 8000; term = 6500; tuition = 12500; homeSunny = 7000; uniforms = 1500; }
      else if (clean.includes('senior') || clean.includes('sr')) { reg = 8500; term = 7000; tuition = 14000; homeSunny = 7500; uniforms = 1500; }

      // Quarter-based fee calculation:
      // Q1 (Apr-Jul): Full annual fees
      // Aug-Sep: Deduct Apr-Jul (4 months tuition); charge 8 months tuition + both Terms + Fixed
      // Q2 (Oct-Dec): Deduct Term 1 & 6 months tuition; charge Term 2 + 6 months tuition + Fixed
      // Q3 (Jan-Mar): Charge Term 2 + 3 months tuition + Fixed
      const admDate = input.admissionDate ? new Date(input.admissionDate) : new Date();
      const month = admDate.getUTCMonth(); // 0 = Jan .. 11 = Dec
      const isQ1 = month >= 3 && month <= 6; // Apr, May, Jun, Jul
      const isAugSep = month === 7 || month === 8; // Aug, Sep
      const isQ2OctDec = month >= 9 && month <= 11; // Oct, Nov, Dec
      const isQ3JanMar = month >= 0 && month <= 2; // Jan, Feb, Mar

      const term1Term = isQ2OctDec || isQ3JanMar ? 0 : term / 2;
      const term2Term = term / 2;

      let term1Tuit = 0;
      let term2Tuit = 0;
      const monthlyTuit = tuition / 12;

      if (isQ1) {
        term1Tuit = tuition / 2;
        term2Tuit = tuition / 2;
      } else if (isAugSep) {
        term1Tuit = Math.round(monthlyTuit * 2);
        term2Tuit = tuition / 2;
      } else if (isQ2OctDec) {
        term1Tuit = 0;
        term2Tuit = tuition / 2;
      } else {
        term1Tuit = 0;
        term2Tuit = Math.round(monthlyTuit * 3);
      }

      feeStructures = [
        { id: 'fs-reg', feeType: 'REGISTRATION' as any, totalAmount: reg, term1Amount: reg, term2Amount: 0 } as any,
        { id: 'fs-term', feeType: 'TERM_FEE' as any, totalAmount: term1Term + term2Term, term1Amount: term1Term, term2Amount: term2Term } as any,
        { id: 'fs-tuit', feeType: 'TUITION_FEE' as any, totalAmount: term1Tuit + term2Tuit, term1Amount: term1Tuit, term2Amount: term2Tuit } as any,
        { id: 'fs-app', feeType: 'ACTIVITY_FEE' as any, totalAmount: homeSunny, term1Amount: homeSunny, term2Amount: 0 } as any,
        ...(uniforms > 0 ? [{ id: 'fs-uni', feeType: 'UNIFORM_FEE' as any, totalAmount: uniforms, term1Amount: uniforms, term2Amount: 0 } as any] : []),
      ];
    }

    // For PlayGroup & Nursery, or whenever uniform fee is 0, filter out UNIFORM_FEE
    const progClean = (program?.name || input.programId || '').toLowerCase();
    const isJrOrSrProg = progClean.includes('junior') || progClean.includes('senior') || progClean.includes('jr') || progClean.includes('sr');
    if (!isJrOrSrProg) {
      feeStructures = feeStructures.filter((fs) => fs.feeType !== 'UNIFORM_FEE');
    }
    // Filter out any 0 amount fee items so zero amount rows never appear
    feeStructures = feeStructures.filter((fs) => Number(fs.totalAmount) > 0);

    const subtotal = feeStructures.reduce(
      (sum, fs) => sum + Number(fs.totalAmount),
      0
    );

    let discount: any = null;
    let discountAmount = 0;

    if (input.discountTypeId && input.discountTypeId !== 'none') {
      discount = await prisma.discountType.findFirst({
        where: {
          OR: [
            { id: input.discountTypeId },
            { name: { contains: input.discountTypeId, mode: 'insensitive' } },
          ],
        },
      });

      if (discount) {
        if (discount.percentage) {
          discountAmount = (subtotal * Number(discount.percentage)) / 100;
        } else if (discount.flatAmount) {
          discountAmount = Number(discount.flatAmount);
        }
      } else {
        const discKey = input.discountTypeId.toLowerCase();
        if (discKey.includes('sibling')) discountAmount = subtotal * 0.1;
        else if (discKey.includes('staff')) discountAmount = subtotal * 0.2;
        else if (discKey.includes('early')) discountAmount = 1500;
      }
    }

    const feeBreakup = feeStructures.map((fs) => {
      const baseTotal = Number(fs.totalAmount);
      const term1Base = Number(fs.term1Amount);
      const term2Base = Number(fs.term2Amount);

      let componentDiscount = 0;
      if (discountAmount > 0 && subtotal > 0) {
        componentDiscount = roundCurrency(discountAmount * (baseTotal / subtotal));
      }

      const netTerm1 = roundCurrency(term1Base - (baseTotal > 0 ? componentDiscount * (term1Base / baseTotal) : 0));
      const netTerm2 = roundCurrency(term2Base - (baseTotal > 0 ? componentDiscount * (term2Base / baseTotal) : 0));

      return {
        feeType: fs.feeType,
        totalAmount: baseTotal,
        discountAmount: componentDiscount,
        term1Amount: netTerm1,
        term2Amount: netTerm2,
      };
    });

    const totalAmount = roundCurrency(Math.max(0, subtotal - discountAmount));

    return {
      feeBreakup,
      subtotal: roundCurrency(subtotal),
      discountAmount: roundCurrency(discountAmount),
      totalAmount,
      term1Total: roundCurrency(feeBreakup.reduce((sum, fee) => sum + fee.term1Amount, 0)),
      term2Total: roundCurrency(feeBreakup.reduce((sum, fee) => sum + fee.term2Amount, 0)),
      programName: program?.name || input.programId,
    };
  }

  /**
   * Get receipts for an admission
   */
  async getReceipts(admissionId: string, schoolId?: string) {
    const where: any = { id: admissionId, deletedAt: null };
    if (schoolId) {
      where.schoolId = schoolId;
    }
    const admission = await prisma.admission.findFirst({
      where,
      include: {
        student: {
          include: {
            parent: true,
          },
        },
        program: { select: { id: true, name: true, shortName: true } },
        batch: { select: { id: true, timeSlot: true } },
        academicYear: { select: { id: true, label: true } },
        school: { select: { id: true, name: true, code: true, address: true, city: true, phone: true } },
        invoices: {
          where: { deletedAt: null },
          select: {
            id: true,
            invoiceNumber: true,
            term1Amount: true,
            term2Amount: true,
            totalAmount: true,
            discountAmount: true,
            netAmount: true,
            status: true,
            createdAt: true,
          },
        },
      },
    });

    if (!admission) {
      throw new AppError('Admission not found', 404);
    }

    const receipts = await prisma.receipt.findMany({
      where: { admissionId, deletedAt: null },
      orderBy: { receiptDate: 'desc' },
    });

    // Ensure invoice number matches student UIN format (e.g. SNK/3201/0007/2026)
    const formattedInvoices = admission.invoices.map((inv) => {
      const uin = admission.student?.uin;
      let invoiceNumber = inv.invoiceNumber;
      if (uin && (!invoiceNumber || invoiceNumber.startsWith('INV-') || !invoiceNumber.includes(uin))) {
        invoiceNumber = uin;
      }
      invoiceNumber = formatInvoiceNumber(invoiceNumber || uin);
      return {
        ...inv,
        invoiceNumber,
      };
    });

    // Separate Invoice (Term) receipts from Other / Independent receipts
    // Only receipts linked to the invoice count towards invoice payment
    // Independent / Other receipts (admission form fee, uniform, transport, etc.) do NOT reduce invoice balance
    const isFormFee = (r: any) => {
      const branch = (r.bankBranch || '').toLowerCase();
      const notes = ((r as any).notes || '').toLowerCase();
      return branch.includes('form') || notes.includes('form') || Number(r.amount) === 500;
    };
    const invoiceReceipts = receipts.filter((r) => !r.isCancelled && r.invoiceId !== null && !isFormFee(r));
    const otherReceipts = receipts.filter((r) => !r.isCancelled && (r.invoiceId === null || isFormFee(r)));

    const term1Total = admission.invoices.reduce((sum, inv) => sum + Number(inv.term1Amount), 0);
    const term2Total = admission.invoices.reduce((sum, inv) => sum + Number(inv.term2Amount), 0);
    const totalInvoiced = admission.invoices.reduce((sum, inv) => sum + Number(inv.netAmount), 0);

    // Calculate Term 1 vs Term 2 collections
    let term1Received = 0;
    let term2Received = 0;

    invoiceReceipts.forEach((r) => {
      const amt = Number(r.amount);
      const branchNote = (r.bankBranch || '').toLowerCase();
      if (branchNote.includes('term 2') || branchNote.includes('term2')) {
        term2Received += amt;
      } else if (branchNote.includes('term 1') || branchNote.includes('term1')) {
        term1Received += amt;
      } else {
        // Automatically allocate to Term 1 until filled, then overflow to Term 2
        if (term1Received < term1Total) {
          const needed = term1Total - term1Received;
          if (amt <= needed) {
            term1Received += amt;
          } else {
            term1Received += needed;
            term2Received += (amt - needed);
          }
        } else {
          term2Received += amt;
        }
      }
    });

    const totalReceived = term1Received + term2Received;
    const cappedTotalReceived = totalInvoiced > 0 ? Math.min(totalReceived, totalInvoiced) : totalReceived;
    const cappedTerm1Received = term1Total > 0 ? Math.min(term1Received, term1Total) : term1Received;
    const cappedTerm2Received = term2Total > 0 ? Math.min(term2Received, term2Total) : term2Received;
    const otherTotalReceived = otherReceipts.reduce((sum, r) => sum + Number(r.amount), 0);

    return {
      student: admission.student,
      program: admission.program,
      batch: admission.batch?.timeSlot || 'Morning Shift',
      academicYear: admission.academicYear,
      school: admission.school,
      invoices: formattedInvoices,
      receipts,
      invoiceReceipts,
      otherReceipts,
      summary: {
        term1Amount: roundCurrency(term1Total),
        term1Received: roundCurrency(cappedTerm1Received),
        term1Balance: roundCurrency(Math.max(0, term1Total - cappedTerm1Received)),
        term2Amount: roundCurrency(term2Total),
        term2Received: roundCurrency(cappedTerm2Received),
        term2Balance: roundCurrency(Math.max(0, term2Total - cappedTerm2Received)),
        totalAmount: roundCurrency(totalInvoiced),
        amountReceived: roundCurrency(cappedTotalReceived),
        balanceAmount: roundCurrency(Math.max(0, totalInvoiced - cappedTotalReceived)),
        otherTotalReceived: roundCurrency(otherTotalReceived),
      },
    };
  }

  async getReceiptById(receiptId: string, schoolId?: string) {
    const receipt = await prisma.receipt.findFirst({
      where: {
        id: receiptId,
        deletedAt: null,
        ...(schoolId ? { admission: { schoolId } } : {}),
      },
      include: {
        admission: {
          include: {
            student: {
              include: {
                parent: true,
              },
            },
            program: true,
            batch: true,
            academicYear: true,
            school: true,
          },
        },
        invoice: true,
      },
    });

    if (!receipt) {
      throw new AppError('Receipt not found', 404);
    }

    if (receipt.invoice) {
      (receipt.invoice as any).invoiceNumber = formatInvoiceNumber(
        receipt.invoice.invoiceNumber || receipt.admission?.student?.uin
      );
    }

    return receipt;
  }

  /**
   * Delete a receipt (soft-delete) and recalculate invoice status
   */
  async deleteReceipt(receiptId: string, schoolId?: string, userId?: string) {
    const receipt = await prisma.receipt.findFirst({
      where: {
        id: receiptId,
        deletedAt: null,
        ...(schoolId ? { admission: { schoolId } } : {}),
      },
      include: {
        admission: true,
      },
    });

    if (!receipt) {
      throw new AppError('Receipt not found or already deleted', 404);
    }

    const updated = await prisma.$transaction(async (tx) => {
      const deleted = await tx.receipt.update({
        where: { id: receiptId },
        data: {
          deletedAt: new Date(),
          isCancelled: true,
          cancelledAt: new Date(),
          cancelReason: 'Deleted by user',
        },
      });

      if (receipt.invoiceId) {
        const invoice = await tx.invoice.findUnique({ where: { id: receipt.invoiceId } });
        if (invoice) {
          const totalPaid = await tx.receipt.aggregate({
            where: {
              invoiceId: receipt.invoiceId,
              isCancelled: false,
              deletedAt: null,
            },
            _sum: { amount: true },
          });
          const paidAmount = Number(totalPaid._sum.amount || 0);

          let newStatus: any = 'GENERATED';
          if (paidAmount >= Number(invoice.netAmount)) {
            newStatus = 'PAID';
          } else if (paidAmount > 0) {
            newStatus = 'PARTIALLY_PAID';
          }

          await tx.invoice.update({
            where: { id: receipt.invoiceId },
            data: { status: newStatus },
          });
        }
      }

      return deleted;
    });

    if (userId) {
      await createAuditLog({
        userId,
        action: 'DELETE',
        entity: 'Receipt',
        entityId: receipt.id,
        oldValue: receipt,
      });
    }

    return updated;
  }

  /**
   * Add a receipt
   */
  async createReceipt(schoolId: string, input: CreateReceiptInput, userId: string) {
    const receiptAmount = roundCurrency(Number(input.amount));
    if (isNaN(receiptAmount) || receiptAmount <= 0) {
      throw new AppError('Receipt amount must be greater than 0', 400);
    }

    // Verify admission strictly belongs to the school (prevents IDOR)
    const admission = await prisma.admission.findFirst({
      where: { id: input.admissionId, schoolId, deletedAt: null },
    });

    if (!admission) {
      throw new AppError('Admission not found or access denied for this school', 404);
    }

    const branchOrNotes = `${input.bankBranch || ''} ${input.notes || ''} ${(input as any).remarks || ''}`.toLowerCase();
    const isExplicitOther =
      Boolean((input as any).isOther) ||
      branchOrNotes.includes('form') ||
      branchOrNotes.includes('bounce') ||
      branchOrNotes.includes('transfer charge') ||
      branchOrNotes.includes('transport') ||
      branchOrNotes.includes('winter uniform') ||
      branchOrNotes.includes('event') ||
      branchOrNotes.includes('celebration');

    const receipt = await prisma.$transaction(async (tx) => {
      // Resolve target invoice for regular fee receipts
      let targetInvoiceId: string | null = input.invoiceId || null;
      if (!targetInvoiceId && !isExplicitOther) {
        const activeInvoice = await tx.invoice.findFirst({
          where: { admissionId: input.admissionId, deletedAt: null },
          orderBy: { createdAt: 'desc' },
        });
        if (activeInvoice) {
          targetInvoiceId = activeInvoice.id;
        }
      }

      let existingPaid = 0;
      let invoiceNetAmount = 0;

      if (targetInvoiceId && !isExplicitOther) {
        const invoice = await tx.invoice.findFirst({
          where: { id: targetInvoiceId, admissionId: input.admissionId, deletedAt: null },
        });
        if (!invoice) {
          throw new AppError('Invoice not found for this admission', 404);
        }

        invoiceNetAmount = roundCurrency(Number(invoice.netAmount));

        // Calculate cumulative payments across all active receipts for this invoice
        const existingReceipts = await tx.receipt.findMany({
          where: {
            invoiceId: targetInvoiceId,
            isCancelled: false,
            deletedAt: null,
          },
          select: { amount: true, bankBranch: true },
        });

        existingPaid = roundCurrency(
          existingReceipts
            .filter((r) => !(r.bankBranch || '').toLowerCase().includes('form'))
            .reduce((sum, r) => sum + Number(r.amount), 0)
        );

        const remainingBalance = roundCurrency(Math.max(0, invoiceNetAmount - existingPaid));

        if (remainingBalance <= 0) {
          throw new AppError('Full fee has already been paid. Additional receipts cannot be generated.', 400);
        }

        if (receiptAmount > remainingBalance) {
          throw new AppError(
            `Payment amount (₹${receiptAmount.toFixed(2)}) exceeds remaining balance (₹${remainingBalance.toFixed(2)}).`,
            400
          );
        }
      }

      // Atomically generate receipt number inside transaction
      const receiptNumber = await getNextSequenceNumber('RCP', schoolId, tx, 6);

      const newReceipt = await tx.receipt.create({
        data: {
          receiptNumber,
          receiptDate: input.receiptDate ? new Date(input.receiptDate) : new Date(),
          amount: receiptAmount,
          paymentMode: input.paymentMode as any,
          bankName: input.bankName,
          bankBranch: input.bankBranch || input.notes || (input as any).term || null,
          chequeNumber: input.chequeNumber,
          chequeDate: input.chequeDate ? new Date(input.chequeDate) : null,
          transactionId: input.transactionId,
          admissionId: input.admissionId,
          invoiceId: isExplicitOther ? null : targetInvoiceId,
        },
      });

      // Update invoice status accurately (without double-counting)
      if (targetInvoiceId && !isExplicitOther) {
        const paidAmount = roundCurrency(existingPaid + receiptAmount);

        let newStatus: 'GENERATED' | 'PARTIALLY_PAID' | 'PAID' = 'GENERATED';
        if (paidAmount >= invoiceNetAmount) newStatus = 'PAID';
        else if (paidAmount > 0) newStatus = 'PARTIALLY_PAID';

        await tx.invoice.update({
          where: { id: targetInvoiceId },
          data: { status: newStatus },
        });
      }

      // Compute accurate running balance from previous SOA ledger entry
      const lastSoa = await tx.sOAEntry.findFirst({
        where: { schoolId },
        orderBy: { createdAt: 'desc' },
        select: { balance: true },
      });
      const previousBalance = lastSoa?.balance ? Number(lastSoa.balance) : 0;
      const newRunningBalance = previousBalance - receiptAmount;

      // Generate SOA Entry
      await tx.sOAEntry.create({
        data: {
          schoolId,
          entryDate: new Date(),
          particulars: `Payment Received - ${receiptNumber}`,
          entryType: 'ADVANCE',
          invoiceAmount: 0,
          receiptAmount,
          balance: newRunningBalance,
        },
      });

      return newReceipt;
    });

    await createAuditLog({
      userId,
      action: 'CREATE',
      entity: 'Receipt',
      entityId: receipt.id,
      newValue: receipt,
    });

    return receipt;
  }

  /**
   * Create deposit slip from selected cheque receipts
   */
  async createDeposit(schoolId: string, input: DepositInput, userId: string) {
    const result = await prisma.$transaction(async (tx) => {
      // Verify all receipts belong to school and are cheques
      const receipts = await tx.receipt.findMany({
        where: {
          id: { in: input.receiptIds },
          admission: { schoolId },
          paymentMode: 'CHEQUE',
          depositId: null,
          isCancelled: false,
        },
      });

      if (receipts.length !== input.receiptIds.length) {
        throw new AppError('Some receipts are invalid, already deposited, or not cheques', 400);
      }

      const totalAmount = receipts.reduce((sum, r) => sum + Number(r.amount), 0);
      const slipNumber = await getNextSequenceNumber('DEP', schoolId, tx, 5);

      const deposit = await tx.deposit.create({
        data: {
          depositDate: new Date(),
          bankName: input.bankName,
          bankBranch: input.bankBranch,
          totalAmount,
          status: 'PENDING',
          slipNumber,
          schoolId,
        },
      });

      // Link receipts to deposit
      await tx.receipt.updateMany({
        where: { id: { in: input.receiptIds } },
        data: { depositId: deposit.id },
      });

      return { deposit, receiptCount: receipts.length };
    });

    await createAuditLog({
      userId,
      action: 'CREATE',
      entity: 'Deposit',
      entityId: result.deposit.id,
      newValue: { ...result.deposit, receiptCount: result.receiptCount },
    });

    return { ...result.deposit, receiptCount: result.receiptCount };
  }

  /**
   * Get pending cheques for deposit (Deposit Screen)
   */
  async getPendingDeposits(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '25', 10), 100);
    const skip = (page - 1) * limit;

    const where: any = {
      // admission: { schoolId },
      paymentMode: 'CHEQUE',
      depositId: null,
      isCancelled: false,
      deletedAt: null,
    };

    if (query.search) {
      where.OR = [
        { chequeNumber: { contains: query.search } },
        { admission: { student: { firstName: { contains: query.search, mode: 'insensitive' } } } },
        { admission: { student: { lastName: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { chequeDate: 'desc' },
        include: {
          admission: {
            select: {
              admissionType: true,
              student: { select: { firstName: true, lastName: true } },
            },
          },
        },
      }),
      prisma.receipt.count({ where }),
    ]);

    return {
      data: receipts,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Convert cash receipt to cheque or online
   */
  async convertPaymentMode(schoolId: string, input: ConvertPaymentInput, userId: string) {
    const receipt = await prisma.receipt.findFirst({
      where: {
        id: input.receiptId,
        // admission: { schoolId },
        paymentMode: 'CASH',
        isCancelled: false,
      },
    });

    if (!receipt) {
      throw new AppError('Cash receipt not found or already converted', 404);
    }

    const updated = await prisma.receipt.update({
      where: { id: input.receiptId },
      data: {
        paymentMode: input.newPaymentMode as any,
        bankName: input.bankName,
        chequeNumber: input.chequeNumber,
        chequeDate: input.chequeDate ? new Date(input.chequeDate) : null,
        transactionId: input.transactionId,
      },
    });

    await createAuditLog({
      userId,
      action: 'CONVERT_PAYMENT',
      entity: 'Receipt',
      entityId: receipt.id,
      oldValue: { paymentMode: 'CASH' },
      newValue: { paymentMode: input.newPaymentMode },
    });

    return updated;
  }

  /**
   * Get cash receipts for conversion (Convert Cash to Cheque / Online pages)
   */
  async getCashReceipts(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '50', 10), 100);
    const skip = (page - 1) * limit;

    const where: any = {
      // admission: { schoolId },
      paymentMode: 'CASH',
      isCancelled: false,
      deletedAt: null,
    };

    if (query.month) {
      // Month could be "YYYY-MM" (e.g. "2026-04") or "MM" (e.g. "04")
      if (typeof query.month === 'string' && query.month.includes('-')) {
        const [yearStr, monthStr] = query.month.split('-');
        const year = parseInt(yearStr, 10);
        const month = parseInt(monthStr, 10) - 1;
        const startDate = new Date(Date.UTC(year, month, 1));
        const endDate = new Date(Date.UTC(year, month + 1, 0, 23, 59, 59, 999));
        where.receiptDate = { gte: startDate, lte: endDate };
      } else {
        const monthNum = parseInt(query.month, 10) - 1;
        if (!isNaN(monthNum)) {
          const currentYear = new Date().getFullYear();
          const startDate = new Date(Date.UTC(currentYear, monthNum, 1));
          const endDate = new Date(Date.UTC(currentYear, monthNum + 1, 0, 23, 59, 59, 999));
          where.receiptDate = { gte: startDate, lte: endDate };
        }
      }
    }

    if (query.search) {
      where.OR = [
        { receiptNumber: { contains: query.search } },
        { admission: { student: { firstName: { contains: query.search, mode: 'insensitive' } } } },
        { admission: { student: { lastName: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { receiptDate: 'desc' },
        include: {
          admission: {
            select: {
              admissionType: true,
              student: { select: { firstName: true, lastName: true } },
              program: { select: { name: true } },
            },
          },
        },
      }),
      prisma.receipt.count({ where }),
    ]);

    return {
      data: receipts,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Bulk convert cash receipts to cheque or online
   */
  async convertBulkPayment(schoolId: string, input: ConvertBulkPaymentInput, userId: string) {
    const receipts = await prisma.receipt.findMany({
      where: {
        id: { in: input.receiptIds },
        // admission: { schoolId },
        paymentMode: 'CASH',
        isCancelled: false,
      },
    });

    if (receipts.length !== input.receiptIds.length) {
      throw new AppError('Some receipts are invalid, already converted, or not cash', 400);
    }

    const updated = await prisma.receipt.updateMany({
      where: { id: { in: input.receiptIds } },
      data: {
        paymentMode: input.newPaymentMode as any,
        bankName: input.bankName || null,
        bankBranch: input.bankBranch || null,
        chequeNumber: input.chequeNumber || null,
        chequeDate: input.chequeDate ? new Date(input.chequeDate) : null,
        // Store paymentGateway as transactionId prefix so gateway-based filtering
        // (HDFC/PAYTM contains search) works on the Online Payments page
        transactionId: input.transactionId || (input.paymentGateway ? `${input.paymentGateway}-CONVERTED` : null),
      },
    });

    await createAuditLog({
      userId,
      action: 'BULK_CONVERT_PAYMENT',
      entity: 'Receipt',
      newValue: { receiptIds: input.receiptIds, newPaymentMode: input.newPaymentMode, count: updated.count },
    });

    return { converted: updated.count };
  }

  /**
   * List deposit slips (Print & View Deposit Slip)
   */
  async listDeposits(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '25', 10), 100);
    const skip = (page - 1) * limit;

    const [deposits, total] = await Promise.all([
      prisma.deposit.findMany({
        where: { /* schoolId */ },
        skip,
        take: limit,
        orderBy: { depositDate: 'desc' },
        include: {
          receipts: {
            select: {
              id: true,
              receiptNumber: true,
              amount: true,
              paymentMode: true,
              chequeNumber: true,
              chequeDate: true,
              bankName: true,
              bankBranch: true,
              admission: {
                select: {
                  student: { select: { firstName: true, lastName: true } },
                  program: { select: { name: true } },
                },
              },
            },
          },
        },
      }),
      prisma.deposit.count({ where: { /* schoolId */ } }),
    ]);

    return {
      data: deposits,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Funds Transfer Summary Report
   */
  async getFundsTransferSummary(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '25', 10), 100);
    const skip = (page - 1) * limit;

    // Group receipts by date + payment mode to build a transfer summary
    const where: any = {
      // admission: { schoolId },
      isCancelled: false,
      deletedAt: null,
    };

    if (query.from || query.to) {
      where.receiptDate = {};
      if (query.from) where.receiptDate.gte = new Date(query.from);
      if (query.to) where.receiptDate.lte = new Date(query.to);
    }

    const receipts = await prisma.receipt.findMany({
      where,
      orderBy: { receiptDate: 'desc' },
      include: {
        admission: {
          select: {
            student: { select: { firstName: true, lastName: true } },
            program: { select: { name: true } },
          },
        },
      },
    });

    // Group by receiptDate to create transfer summaries
    const grouped: Record<string, any> = {};
    receipts.forEach((r) => {
      const dateKey = r.receiptDate.toISOString().split('T')[0];
      if (!grouped[dateKey]) {
        grouped[dateKey] = {
          dateOfTransfer: dateKey,
          receiptType: 'Fee Collection',
          franchiseeShare: 0,
          llplShare: 0,
          slplShare: 0,
          taxAmount: 0,
          welcomeKit: 0,
          totalLLPLShare: 0,
          totalSLPLShare: 0,
          chequeAmount: 0,
          receipts: [],
        };
      }
      const amount = Number(r.amount);
      // Simplified royalty split (franchisee 70%, SLPL 30%)
      grouped[dateKey].franchiseeShare += amount * 0.7;
      grouped[dateKey].llplShare += amount * 0.3;
      grouped[dateKey].slplShare += amount * 0.3;
      grouped[dateKey].taxAmount += amount * 0.18 * 0.3; // GST on SLPL share
      grouped[dateKey].totalLLPLShare += amount * 0.3;
      grouped[dateKey].totalSLPLShare += amount * 0.3;
      if (r.paymentMode === 'CHEQUE') grouped[dateKey].chequeAmount += amount;
      grouped[dateKey].receipts.push(r);
    });

    const data = Object.values(grouped);
    const paged = data.slice(skip, skip + limit);

    return {
      data: paged,
      total: data.length,
      pagination: { page, limit, total: data.length, totalPages: Math.ceil(data.length / limit) },
    };
  }

  /**
   * Fee Collection through Homebuddy App
   */
  async getHomebuddyReceipts(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '25', 10), 100);
    const skip = (page - 1) * limit;

    const where: any = {
      // admission: { schoolId },
      paymentMode: 'ONLINE',
      isCancelled: false,
      deletedAt: null,
      transactionId: { not: null },
    };

    if (query.search) {
      where.OR = [
        { receiptNumber: { contains: query.search } },
        { admission: { student: { firstName: { contains: query.search, mode: 'insensitive' } } } },
        { admission: { student: { lastName: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { receiptDate: 'desc' },
        include: {
          admission: {
            select: {
              student: { select: { uin: true, firstName: true, lastName: true } },
              program: { select: { name: true } },
            },
          },
        },
      }),
      prisma.receipt.count({ where }),
    ]);

    return {
      data: receipts,
      total,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Online Payment Details
   */
  async getOnlinePayments(schoolId: string, query: any) {
    const page = parseInt(query.page || '1', 10);
    const limit = Math.min(parseInt(query.limit || '25', 10), 100);
    const skip = (page - 1) * limit;

    const where: any = {
      // admission: { schoolId },
      deletedAt: null,
      paymentMode: { in: ['ONLINE', 'PAYTM_POS', 'BANK_TRANSFER'] },
    };

    if (query.paymentGateway && query.paymentGateway !== 'All') {
      where.transactionId = { contains: query.paymentGateway };
    }
    if (query.paymentStatus && query.paymentStatus !== 'All') {
      if (query.paymentStatus === 'CANCELLED') {
        where.isCancelled = true;
      } else if (query.paymentStatus === 'SUCCESS') {
        where.isCancelled = false;
      } else if (query.paymentStatus === 'FAILED') {
        where.isCancelled = true;
      }
    }
    if (query.from || query.to) {
      where.receiptDate = {};
      if (query.from) where.receiptDate.gte = new Date(query.from);
      if (query.to) where.receiptDate.lte = new Date(query.to);
    }
    if (query.search) {
      where.OR = [
        { receiptNumber: { contains: query.search } },
        { transactionId: { contains: query.search } },
        { admission: { student: { firstName: { contains: query.search, mode: 'insensitive' } } } },
      ];
    }

    const [receipts, total] = await Promise.all([
      prisma.receipt.findMany({
        where,
        skip,
        take: limit,
        orderBy: { receiptDate: 'desc' },
        include: {
          admission: {
            select: {
              student: { select: { uin: true, firstName: true, lastName: true } },
              program: { select: { name: true } },
            },
          },
        },
      }),
      prisma.receipt.count({ where }),
    ]);

    return {
      data: receipts,
      total,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  /**
   * Generate Receipt PDF buffer and send to parent's registered email
   */
  async sendReceiptEmail(
    receiptId: string,
    schoolId?: string,
    overrideEmail?: string,
    brand?: { code?: string; name?: string }
  ) {
    const receipt = await this.getReceiptById(receiptId, schoolId);
    const stu = receipt.admission?.student;
    const par = stu?.parent;
    const targetEmail = (overrideEmail || par?.fatherEmail || par?.motherEmail || '').trim();

    if (!targetEmail) {
      throw new AppError("Parent's registered email ID not found in records.", 400);
    }

    const studentName = `${stu?.firstName || ''} ${stu?.lastName || ''}`.trim() || 'Student';
    const parentName = par?.motherName || par?.fatherName || 'Parent';
    const programName = receipt.admission?.program?.name || 'Nursery';
    const batchName = receipt.admission?.batch?.timeSlot || 'Morning Shift';
    const schoolName = receipt.admission?.school?.name || brand?.name || 'SUNOIAKIDS PRE-SCHOOL';
    const invoiceNumber = receipt.invoice?.invoiceNumber || formatInvoiceNumber(stu?.uin, brand?.code);
    const receiptDate = receipt.receiptDate
      ? new Date(receipt.receiptDate).toLocaleDateString('en-GB')
      : new Date().toLocaleDateString('en-GB');
    const amountPaid = Number(receipt.amount || 0).toFixed(2);

    // Build Receipt PDF using pdfkit
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const PDFDocument = require('pdfkit');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const fs = require('fs');
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const path = require('path');
    const logoCandidates = [
      path.resolve(__dirname, '../../../assets/suryadhi-learning.png'),
      path.resolve(process.cwd(), 'assets/suryadhi-learning.png'),
    ];
    const logoPath = logoCandidates.find((p: string) => fs.existsSync(p));

    const pdfBuffer: Buffer = await new Promise((resolve, reject) => {
      const doc = new PDFDocument({ size: 'A4', margin: 40 });
      const chunks: Buffer[] = [];
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);

      let headerBottomY = 40;
      if (logoPath) {
        doc.image(logoPath, 40, 36, { fit: [130, 48] });
        headerBottomY = 90;
      }

      const textX = logoPath ? 182 : 40;
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#1e3a8a').text('Suryadhi Learning Private Limited', textX, 38);
      doc.fontSize(8.2).font('Helvetica').fillColor('#475569')
        .text('51, Keshar Nagar, Nakane Road, Deopur, Dhule, Maharashtra - 424002', textX, 55)
        .text('Email: Info@suryadhi-learning.com  |  Mobile: 7507791135, 02562 275135', textX, 67);
      doc.fontSize(14).font('Helvetica-Bold').fillColor('#0f172a').text('FEE RECEIPT', 40, 42, { align: 'right' });
      doc.y = Math.max(headerBottomY, doc.y + 10);

      doc.moveTo(40, doc.y).lineTo(555, doc.y).strokeColor('#cbd5e1').stroke();
      doc.moveDown(0.8);

      doc.fontSize(10).font('Helvetica-Bold').fillColor('#0f172a').text(`Receipt No: ${receipt.receiptNumber}`);
      doc.moveUp(1);
      doc.font('Helvetica').text(`Date: ${receiptDate}`, { align: 'right' });
      doc.moveDown(0.8);

      doc.fontSize(10).font('Helvetica').fillColor('#1e293b')
        .text(`Received with thanks from: ${parentName.toUpperCase()}`)
        .text(`On behalf of Student: ${studentName.toUpperCase()}`)
        .text(`Programme: ${programName}  |  Batch: ${batchName}`)
        .text(`Invoice No: ${invoiceNumber}`)
        .text(`Payment Mode: ${receipt.paymentMode}${receipt.chequeNumber ? ` (Cheque/Ref: ${receipt.chequeNumber})` : ''}`);
      doc.moveDown(1);

      doc.rect(40, doc.y, 515, 28).fillAndStroke('#f1f5f9', '#64748b');
      doc.fillColor('#0f172a').font('Helvetica-Bold').fontSize(11)
        .text('Total Amount Paid', 52, doc.y - 20)
        .text(`Rs. ${amountPaid}`, 40, doc.y - 13, { width: 503, align: 'right' });

      doc.moveDown(2.5);
      doc.fontSize(8.5).font('Helvetica').fillColor('#64748b')
        .text('* This is a computer generated receipt and does not require a physical signature.')
        .text('Suryadhi Learning Pvt. Ltd.');

      doc.end();
    });

    const fileName = `Receipt-${receipt.receiptNumber}.pdf`;
    let sentVia: 'smtp' | 'prepared' = 'prepared';

    // Send via SMTP if configured and nodemailer is available
    const smtpHost = process.env.SMTP_HOST;
    const smtpUser = process.env.SMTP_USER;
    const smtpPass = process.env.SMTP_PASS;
    if (smtpHost && smtpUser && smtpPass) {
      try {
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
          host: smtpHost,
          port: Number(process.env.SMTP_PORT || 587),
          secure: Number(process.env.SMTP_PORT || 587) === 465,
          auth: { user: smtpUser, pass: smtpPass },
        });
        await transporter.sendMail({
          from: process.env.SMTP_FROM || smtpUser,
          to: targetEmail,
          subject: `Fee Receipt - ${receipt.receiptNumber} (${studentName})`,
          text: `Dear ${parentName},\n\nPlease find attached the fee receipt (${receipt.receiptNumber}) of Rs. ${amountPaid} for ${studentName} (${programName}).\n\nRegards,\n${schoolName}`,
          attachments: [{ filename: fileName, content: pdfBuffer, contentType: 'application/pdf' }],
        });
        sentVia = 'smtp';
      } catch {
        sentVia = 'prepared';
      }
    }

    return {
      email: targetEmail,
      studentName,
      receiptNumber: receipt.receiptNumber,
      fileName,
      sentVia,
      pdfBase64: pdfBuffer.toString('base64'),
    };
  }
}

export const feeService = new FeeService();
