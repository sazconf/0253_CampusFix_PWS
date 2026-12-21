const { sendSuccess } = require('../utils/response');
const categoryRepository = require('../repositories/category.repository');

const categoryController = {
  async index(_req, res, next) {
    try {
      const categories = await categoryRepository.findAll();
      return sendSuccess(res, 'Complaint categories retrieved successfully.', { categories });
    } catch (error) {
      return next(error);
    }
  },
};

module.exports = categoryController;
