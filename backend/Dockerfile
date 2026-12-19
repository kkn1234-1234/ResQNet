FROM maven:3.9-eclipse-temurin-21 AS builder
WORKDIR /src
COPY backend/pom.xml backend/
COPY backend/src backend/src
COPY database database
RUN --mount=type=cache,target=/root/.m2 mvn -B -f backend/pom.xml package -DskipTests
FROM eclipse-temurin:21-jre-jammy
RUN apt-get update && apt-get install -y --no-install-recommends curl && useradd -m exercise && mkdir -p /app/.local && chown -R exercise /app
WORKDIR /app
COPY --from=builder /src/backend/target/resqnet-1.0.0.jar app.jar
USER exercise
ENTRYPOINT ["java","-jar","app.jar"]
