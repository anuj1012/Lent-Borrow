# First stage: build the application
FROM eclipse-temurin:21-jdk AS builder

WORKDIR /app

# Copy pom.xml and source code
COPY pom.xml .
COPY src ./src

# Build the application
RUN apt-get update && apt-get install -y maven && \
    mvn clean package -DskipTests

# Second stage: runtime image
FROM eclipse-temurin:21-jre

WORKDIR /app

# Copy the jar file from the builder stage
COPY --from=builder /app/target/money-tracker-*.jar app.jar

EXPOSE 8080

ENTRYPOINT ["java", "-jar", "app.jar"]