function authorize(...roles) {
  return (request, response, next) => {
    if (!request.user || !roles.includes(request.user.role)) {
      return response
        .status(403)
        .json({ success: false, message: "You are not authorized to perform this action." });
    }

    return next();
  };
}

module.exports = authorize;
