import { Request, Response, NextFunction } from 'express';
import { reportsService } from './service';
import { getBrandContext } from '../../utils/helpers';

export class ReportsController {
  private withAcademicYear(req: Request) {
    const academicYearId = (req.query.academicYearId as string) || (req.headers['x-academic-year-id'] as string) || undefined;
    return { ...req.query, ...(academicYearId ? { academicYearId } : {}) };
  }

  async admissions(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getAdmissionsReport(req.user!.schoolId!, this.withAcademicYear(req));
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async enquiries(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getEnquiriesReport(req.user!.schoolId!, this.withAcademicYear(req));
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async paymentDue(req: Request, res: Response, next: NextFunction) {
    try {
      const academicYearId = (req.query.academicYearId as string) || (req.headers['x-academic-year-id'] as string) || undefined;
      const result = await reportsService.getPaymentDueReport(req.user!.schoolId!, academicYearId);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async cancelledReceipts(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getCancelledReceipts(req.user!.schoolId!);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async transfers(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getTransfersReport(req.user!.schoolId!, req.query);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async fcr(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getFCR(req.user!.schoolId!, req.query);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async feeCard(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getFeeCard(req.user!.schoolId!, this.withAcademicYear(req));
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async admissionCount(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getAdmissionCount(req.user!.schoolId!, this.withAcademicYear(req));
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async enquiryCount(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getEnquiryCount(req.user!.schoolId!, this.withAcademicYear(req));
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async onlinePayments(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getOnlinePaymentsReport(req.user!.schoolId!, req.query);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async royaltyForecast(req: Request, res: Response, next: NextFunction) {
    try {
      const result = await reportsService.getForecastedRoyaltyReport(req.user!.schoolId!);
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }

  async lsqEnquiries(req: Request, res: Response, next: NextFunction) {
    try {
      const brand = getBrandContext(req);
      const result = await reportsService.getLSQEnquiriesReport(req.user!.schoolId!, {
        ...req.query,
        brandFranchiseCenter: brand.franchiseCenter,
      });
      res.json({ success: true, ...result });
    } catch (error) { next(error); }
  }
}

export const reportsController = new ReportsController();
