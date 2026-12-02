const isAdmin = (req, res, next) => {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({
      success: false,
      message: 'Akses ditolak. Fitur ini khusus untuk role Admin.',
    });
  }
  next();
};

module.exports = { isAdmin };