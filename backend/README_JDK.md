# JDK Configuration

## Current Setup
The project is configured to use **JDK 21 (LTS)** for maximum compatibility and stability.

## Why JDK 21?
- **LTS (Long Term Support)**: JDK 21 is the current LTS version with long-term support
- **Better Tooling Support**: All Maven plugins and Spring Boot fully support JDK 21
- **Production Ready**: Stable and widely used in production environments
- **Your System**: You already have JDK 21 installed and working

## If You Want to Use JDK 25
If you specifically need JDK 25 features:

1. **Ensure JDK 25 is properly installed** and recognized by Maven
2. **Update IntelliJ IDEA Project SDK**:
   - File → Project Structure → Project → SDK
   - Select JDK 25
3. **Update pom.xml**:
   ```xml
   <java.version>25</java.version>
   <maven.compiler.source>25</maven.compiler.source>
   <maven.compiler.target>25</maven.compiler.target>
   ```
4. **Note**: JDK 25 might be a preview/early access version and may have compatibility issues

## Recommended: Use JDK 21
For the best development experience and production stability, we recommend using JDK 21.











