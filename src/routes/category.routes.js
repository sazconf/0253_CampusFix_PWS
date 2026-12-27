// Category route (GET /api/v1/categories): read-only list of 6 seeded categories for all authenticated roles.
// Keywords: category routes, read-only, rbac, authenticated
const express = require('express');
const categoryController = require('../controllers/category.controller');
const { authenticate } = require('../middleware/auth.middleware');
const { authorize } = require('../middleware/rbac.middleware');

const router = express.Router();

router.get('/', authenticate, authorize('REPORTER', 'ADMIN', 'TECHNICIAN'), categoryController.index);

module.exports = router;
