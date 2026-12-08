function requestLogger(request, response, next) {
  const startedAt = process.hrtime.bigint();
  const path = request.originalUrl.split("?")[0];

  response.on("finish", () => {
    const elapsedMilliseconds =
      Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    const responseTime = Math.round(elapsedMilliseconds);

    console.log(
      `[${request.method}] [${path}] [${response.statusCode}] [${responseTime} ms]`,
    );
  });

  next();
}

module.exports = requestLogger;
