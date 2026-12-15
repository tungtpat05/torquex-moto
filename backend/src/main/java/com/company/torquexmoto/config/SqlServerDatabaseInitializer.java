package com.company.torquexmoto.config;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.BeansException;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Component;

import javax.sql.DataSource;
import java.sql.Connection;
import java.sql.DriverManager;
import java.sql.SQLException;
import java.sql.Statement;
import java.util.Optional;
import java.util.Properties;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Ensures the target SQL Server database exists before Flyway/JPA initializes against it.
 * Enabled via {@code app.datasource.auto-create-db=true} for fresh container deployments.
 */
@Slf4j
@Component
@ConditionalOnProperty(name = "app.datasource.auto-create-db", havingValue = "true")
public class SqlServerDatabaseInitializer implements BeanPostProcessor {

    private static final Pattern DB_NAME_PARAM = Pattern.compile("(?i)(;\\s*(?:databaseName|database)=)([^;]+)");
    private static final Pattern SAFE_DB_IDENTIFIER = Pattern.compile("^[A-Za-z0-9_]+$");
    private static final int MAX_ATTEMPTS = 24;
    private static final long RETRY_DELAY_MS = 2000L;
    private static final String LOGIN_TIMEOUT_SECONDS = "5";

    private final Environment environment;
    private final AtomicBoolean initialized = new AtomicBoolean(false);

    public SqlServerDatabaseInitializer(Environment environment) {
        this.environment = environment;
    }

    @Override
    public Object postProcessAfterInitialization(Object bean, String beanName) throws BeansException {
        if (bean instanceof DataSource && initialized.compareAndSet(false, true)) {
            String url = environment.getProperty("spring.datasource.url", "");
            String username = environment.getProperty("spring.datasource.username", "");
            String password = environment.getProperty("spring.datasource.password", "");
            ensureDatabaseExists(url, username, password);
        }
        return bean;
    }

    public static Optional<MasterTarget> resolveMasterTarget(String jdbcUrl) {
        if (jdbcUrl == null || !jdbcUrl.toLowerCase().startsWith("jdbc:sqlserver:")) {
            return Optional.empty();
        }
        Matcher matcher = DB_NAME_PARAM.matcher(jdbcUrl);
        if (!matcher.find()) {
            return Optional.empty();
        }
        String databaseName = matcher.group(2).trim();
        if (databaseName.isEmpty() || "master".equalsIgnoreCase(databaseName)) {
            return Optional.empty();
        }
        if (!SAFE_DB_IDENTIFIER.matcher(databaseName).matches()) {
            throw new IllegalArgumentException("Unsupported SQL Server database name: " + databaseName);
        }
        String masterUrl = matcher.replaceFirst("$1master");
        return Optional.of(new MasterTarget(databaseName, masterUrl));
    }

    protected void ensureDatabaseExists(String jdbcUrl, String username, String password) {
        Optional<MasterTarget> targetOpt = resolveMasterTarget(jdbcUrl);
        if (targetOpt.isEmpty()) {
            return;
        }
        MasterTarget target = targetOpt.get();
        Properties props = new Properties();
        props.setProperty("user", username);
        props.setProperty("password", password);
        props.setProperty("loginTimeout", LOGIN_TIMEOUT_SECONDS);

        SQLException lastException = null;

        for (int attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
            try (Connection conn = DriverManager.getConnection(target.masterUrl(), props);
                 Statement stmt = conn.createStatement()) {
                stmt.execute("IF DB_ID(N'" + target.databaseName() + "') IS NULL CREATE DATABASE [" + target.databaseName() + "]");
                log.info("Verified SQL Server database '{}' exists", target.databaseName());
                return;
            } catch (SQLException ex) {
                lastException = ex;
                log.warn("Waiting for SQL Server master database (attempt {}/{}): {}", attempt, MAX_ATTEMPTS, ex.getMessage());
                if (attempt < MAX_ATTEMPTS) {
                    try {
                        Thread.sleep(RETRY_DELAY_MS);
                    } catch (InterruptedException ie) {
                        Thread.currentThread().interrupt();
                        throw new IllegalStateException("Interrupted while waiting for SQL Server startup", ie);
                    }
                }
            }
        }
        throw new IllegalStateException("Failed to verify/create SQL Server database '" + target.databaseName() + "'", lastException);
    }

    public record MasterTarget(String databaseName, String masterUrl) {
    }
}
