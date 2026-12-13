package com.company.torquexmoto;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication
@EnableScheduling
public class TorqueXMotoApplication {
    public static void main(String[] args) {
        SpringApplication.run(TorqueXMotoApplication.class, args);
    }
}
