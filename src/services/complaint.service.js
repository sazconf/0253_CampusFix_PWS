// Complaint business logic: combined AND filters, ownership checks, private photo upload/cleanup, and creator XOR rules.
// Keywords: complaint service, cruds, ownership check, assertComplaintAccess, photo cleanup, xor, async, await
const AppError = require('../utils/appError');
const storage = require('../config/storage');
const { validateImageFile, buildStorageKey } = require('../utils/imageValidator');
const categoryRepository = require('../repositories/category.repository');
const complaintRepository = require('../repositories/complaint.repository');
const notificationService = require('./notification.service');

function serializeReport(r) {
  return {
    id: r.id,
    complaint_id: r.complaintId,
    technician_id: r.technicianId,
    technician: r.technician || null,
    remark: r.remark,
    has_photo: Boolean(r.photoPath),
    photo_url: r.photoPath ? `/api/v1/completion-reports/${r.id}/photo` : null,
    submitted_at: r.submittedAt,
    review_status: r.reviewStatus,
    review_remark: r.reviewRemark,
    reviewed_by_admin_id: r.reviewedByAdminId,
    reviewed_by_admin: r.reviewedByAdmin || null,
    reviewed_at: r.reviewedAt,
  };
}

// Serializes complaint DTO without leaking internal Supabase storage key (photoPath).
function serializeComplaint(c) {
  return {
    id: c.id,
    reporter_id: c.reporterId,
    created_by_admin_id: c.createdByAdminId,
    reporter: c.reporter || null,
    created_by_admin: c.createdByAdmin || null,
    category_id: c.categoryId,
    category: c.category || null,
    title: c.title,
    description: c.description,
    location: c.location,
    has_photo: Boolean(c.photoPath),
    photo_url: c.photoPath ? `/api/v1/complaints/${c.id}/photo` : null,
    status: c.status,
    admin_closure_remark: c.adminClosureRemark,
    assignment: c.assignment
      ? {
          id: c.assignment.id,
          technician_id: c.assignment.technicianId,
          technician: c.assignment.technician || null,
          assigned_by_admin_id: c.assignment.assignedByAdminId,
          assigned_by_admin: c.assignment.assignedByAdmin || null,
          assigned_at: c.assignment.assignedAt,
        }
      : null,
    completion_reports: Array.isArray(c.completionReports) ? c.completionReports.map(serializeReport) : undefined,
    created_at: c.createdAt,
    updated_at: c.updatedAt,
  };
}

// Authorization guard: ADMIN views all, REPORTER views own only, TECHNICIAN views currently assigned only.
// Keywords: authorization, ownership, horizontal privilege check, 403
function assertComplaintAccess(complaint, authUser) {
  if (authUser.role === 'ADMIN') return;
  if (authUser.role === 'REPORTER' && complaint.reporterId === authUser.id) return;
  if (authUser.role === 'TECHNICIAN' && complaint.assignment?.technicianId === authUser.id) return;
  throw AppError.forbidden('You do not have permission to access this complaint.');
}

const complaintService = {
  async listComplaints(authUser, { search, keyword, status, category_id: categoryId, page = 1, per_page: perPage = 20 }) {
    const effectiveSearch = search || keyword || undefined;
    const reporterId = authUser.role === 'REPORTER' ? authUser.id : undefined;

    const { items, total } = await complaintRepository.findMany({
      reporterId,
      search: effectiveSearch,
      status,
      categoryId,
      page,
      perPage,
    });

    return {
      complaints: items.map(serializeComplaint),
      pagination: {
        page,
        per_page: perPage,
        total,
        total_pages: Math.max(1, Math.ceil(total / perPage)),
      },
    };
  },

  async getComplaintById(authUser, id) {
    const complaint = await complaintRepository.findById(id);
    if (!complaint) {
      throw AppError.notFound('Complaint not found.');
    }
    assertComplaintAccess(complaint, authUser);
    return serializeComplaint(complaint);
  },

  async createComplaint(authUser, data, file = null) {
    const category = await categoryRepository.findById(data.category_id);
    if (!category) {
      throw AppError.unprocessableEntity('Validation failed.', {
        category_id: ['Selected complaint category does not exist.'],
      });
    }

    const validatedImage = validateImageFile(file, { required: false, fieldName: 'photo' });
    let uploadedKey = null;

    if (validatedImage) {
      uploadedKey = buildStorageKey('complaints', validatedImage.extension);
      await storage.uploadFile(uploadedKey, validatedImage.buffer, validatedImage.mimeType);
    }

    const complaintData = {
      reporterId: authUser.role === 'REPORTER' ? authUser.id : null,
      createdByAdminId: authUser.role === 'ADMIN' ? authUser.id : null,
      categoryId: data.category_id,
      title: data.title,
      description: data.description,
      location: data.location,
      photoPath: uploadedKey,
      status: 'UNDER_REVIEW',
    };

    try {
      const created = await complaintRepository.createWithInitialHistory({
        complaintData,
        changedByUserId: authUser.id,
      });

      if (authUser.role === 'REPORTER') {
        await notificationService.notifyActiveAdmins({
          complaintId: created.id,
          title: 'New Complaint Submitted',
          message: `Complaint #${created.id} (${created.title}) requires review.`,
        });
      }

      return serializeComplaint(created);
    } catch (error) {
      if (uploadedKey) {
        await storage.deleteFiles([uploadedKey]);
      }
      throw error;
    }
  },

  async updateComplaint(id, data) {
    const existing = await complaintRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Complaint not found.');
    }

    const updateData = {};
    if (data.category_id !== undefined) {
      const category = await categoryRepository.findById(data.category_id);
      if (!category) {
        throw AppError.unprocessableEntity('Validation failed.', {
          category_id: ['Selected complaint category does not exist.'],
        });
      }
      updateData.categoryId = data.category_id;
    }
    if (data.title !== undefined) updateData.title = data.title;
    if (data.description !== undefined) updateData.description = data.description;
    if (data.location !== undefined) updateData.location = data.location;

    const updated = await complaintRepository.updateById(id, updateData);
    return serializeComplaint(updated);
  },

  async deleteComplaint(id) {
    const existing = await complaintRepository.findById(id);
    if (!existing) {
      throw AppError.notFound('Complaint not found.');
    }

    const keysToDelete = [
      existing.photoPath,
      ...(existing.completionReports || []).map((r) => r.photoPath),
    ].filter(Boolean);

    await complaintRepository.deleteById(id);

    if (keysToDelete.length > 0) {
      await storage.deleteFiles(keysToDelete);
    }

    return { deleted_id: id };
  },

  serializeComplaint,
  serializeReport,
  assertComplaintAccess,
};

module.exports = complaintService;
